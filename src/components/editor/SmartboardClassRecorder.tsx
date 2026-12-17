import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toCanvas } from 'html-to-image';
import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Mic,
  MicOff,
  Monitor,
  Pause,
  Play,
  Presentation,
  Square,
  Video,
  X,
} from 'lucide-react';
import { toBanglaDigits } from '../../lib/bn';

type RecordQualityId = '4k-smooth' | '4k-60' | '2k-smooth' | '1080p-light';
type CaptureSourceMode = 'board' | 'screen';

interface QualityPreset {
  id: RecordQualityId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  fps: number;
  videoBitsPerSecond: number;
}

const QUALITY_PRESETS: QualityPreset[] = [
  {
    id: '4k-smooth',
    label: '4K Ultra HD (স্মুথ — হ্যাং হবে না)',
    shortLabel: '4K স্মুথ',
    width: 3840,
    height: 2160,
    fps: 30,
    videoBitsPerSecond: 14_000_000,
  },
  {
    id: '4k-60',
    label: '4K Ultra HD (৬০ FPS আল্ট্রা)',
    shortLabel: '4K 60fps',
    width: 3840,
    height: 2160,
    fps: 60,
    videoBitsPerSecond: 20_000_000,
  },
  {
    id: '2k-smooth',
    label: '2K QHD (১৪৪০p লাইট)',
    shortLabel: '2K 1440p',
    width: 2560,
    height: 1440,
    fps: 30,
    videoBitsPerSecond: 9_000_000,
  },
  {
    id: '1080p-light',
    label: 'Full HD 1080p (সুপার ফাস্ট)',
    shortLabel: '1080p',
    width: 1920,
    height: 1080,
    fps: 30,
    videoBitsPerSecond: 6_000_000,
  },
];

function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function isDisplayCaptureAllowed(): boolean {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
    return false;
  }
  try {
    const docAny = document as unknown as {
      permissionsPolicy?: { allowsFeature?: (f: string) => boolean };
      featurePolicy?: { allowsFeature?: (f: string) => boolean };
    };
    const policy = docAny.permissionsPolicy || docAny.featurePolicy;
    if (policy?.allowsFeature && policy.allowsFeature('display-capture') === false) {
      return false;
    }
    return !isRunningInIframe();
  } catch {
    return false;
  }
}

function pickSupportedMimeType(hasAudio: boolean): { mimeType: string; ext: 'webm' | 'mp4' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  const candidates: Array<{ mimeType: string; ext: 'webm' | 'mp4' }> = hasAudio
    ? [
        { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mimeType: 'video/webm;codecs=h264,opus', ext: 'webm' },
        { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mimeType: 'video/webm', ext: 'webm' },
      ]
    : [
        { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
        { mimeType: 'video/webm;codecs=h264', ext: 'webm' },
        { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
        { mimeType: 'video/webm', ext: 'webm' },
      ];
  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mimeType)) {
      return item;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function formatDurationBn(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `${toBanglaDigits(mm)}:${toBanglaDigits(ss)}`;
}

function formatBytesBn(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${toBanglaDigits(Math.max(1, Math.round(bytes / 1024)))} KB`;
  }
  return `${toBanglaDigits((bytes / (1024 * 1024)).toFixed(1))} MB`;
}

async function renderStageBackgroundCanvas(
  stageEl: HTMLElement,
  backgroundColor: string,
  targetWidth: number
): Promise<HTMLCanvasElement> {
  const rect = stageEl.getBoundingClientRect();
  const logicalW = Math.max(1, Math.round(stageEl.offsetWidth || rect.width));
  const logicalH = Math.max(1, Math.round(stageEl.scrollHeight || rect.height));
  const pixelRatio = Math.min(2.25, Math.max(1.25, targetWidth / Math.max(1, logicalW)));

  const captureOptions = {
    pixelRatio,
    backgroundColor,
    width: logicalW,
    height: logicalH,
    cacheBust: false,
    style: {
      margin: '0',
      transform: 'none',
    },
    filter: (node: HTMLElement) => {
      if (node instanceof HTMLElement && node.dataset.exportSkip === 'true') {
        return false;
      }
      return true;
    },
  };

  try {
    return await toCanvas(stageEl, captureOptions);
  } catch {
    return await toCanvas(stageEl, {
      ...captureOptions,
      skipFonts: true,
    });
  }
}

export interface SmartboardClassRecorderProps {
  classTitle?: string;
  boardStageRef?: React.RefObject<HTMLElement | null>;
  penCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  boardBgHex?: string;
  slideKey?: string;
}

export function SmartboardClassRecorder({
  classTitle,
  boardStageRef,
  penCanvasRef,
  boardBgHex = '#0F241D',
  slideKey = '',
}: SmartboardClassRecorderProps) {
  const canDirectBoardCapture = Boolean(boardStageRef);
  const [captureMode, setCaptureMode] = useState<CaptureSourceMode>(() => {
    // Inside iframe or when display-capture is policy-blocked, default to Direct 4K Board Capture
    if (canDirectBoardCapture && !isDisplayCaptureAllowed()) {
      return 'board';
    }
    return canDirectBoardCapture ? 'board' : 'screen';
  });
  const [qualityId, setQualityId] = useState<RecordQualityId>('4k-smooth');
  const [includeMic, setIncludeMic] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  const [status, setStatus] = useState<'idle' | 'starting' | 'recording' | 'paused'>('idle');
  const [micMuted, setMicMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [actualResLabel, setActualResLabel] = useState('4K');
  const [infoNotice, setInfoNotice] = useState<{ text: string; showOpenTab?: boolean } | null>(null);
  const [recordedVideo, setRecordedVideo] = useState<{
    url: string;
    fileName: string;
    sizeBytes: number;
    durationSec: number;
    resLabel: string;
  } | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const canvasStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);
  const pointerCleanupRef = useRef<(() => void) | null>(null);

  const cachedBgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardBgHexRef = useRef(boardBgHex);
  boardBgHexRef.current = boardBgHex;
  const targetWidthRef = useRef(3840);
  const snapshotInFlightRef = useRef(false);
  const snapshotQueuedRef = useRef(false);
  const snapshotTimerRef = useRef<number | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean; pressed: boolean }>({
    x: 0.5,
    y: 0.5,
    active: false,
    pressed: false,
  });

  const elapsedRef = useRef(0);
  const resLabelRef = useRef('4K');
  const extRef = useRef<'webm' | 'mp4'>('webm');

  useEffect(() => {
    const closeMenu = (e: PointerEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', closeMenu);
    return () => window.removeEventListener('pointerdown', closeMenu);
  }, [menuOpen]);

  const scheduleBoardBgRefresh = useCallback(() => {
    const stageEl = boardStageRef?.current;
    if (!stageEl) return;

    if (snapshotInFlightRef.current) {
      snapshotQueuedRef.current = true;
      return;
    }

    snapshotInFlightRef.current = true;
    void renderStageBackgroundCanvas(stageEl, boardBgHexRef.current, targetWidthRef.current)
      .then((snap) => {
        cachedBgCanvasRef.current = snap;
      })
      .catch(() => undefined)
      .finally(() => {
        snapshotInFlightRef.current = false;
        if (snapshotQueuedRef.current) {
          snapshotQueuedRef.current = false;
          window.setTimeout(() => scheduleBoardBgRefresh(), 80);
        }
      });
  }, [boardStageRef]);

  // Refresh background snapshot whenever slide/answer/theme changes during active board recording
  useEffect(() => {
    if (status === 'recording' || status === 'paused') {
      scheduleBoardBgRefresh();
    }
  }, [slideKey, boardBgHex, status, scheduleBoardBgRefresh]);

  const cleanupStreams = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (snapshotTimerRef.current !== null) {
      window.clearTimeout(snapshotTimerRef.current);
      snapshotTimerRef.current = null;
    }
    observerRef.current?.disconnect();
    observerRef.current = null;
    pointerCleanupRef.current?.();
    pointerCleanupRef.current = null;
    cachedBgCanvasRef.current = null;

    [displayStreamRef.current, canvasStreamRef.current, micStreamRef.current].forEach((stream) => {
      stream?.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
    });
    displayStreamRef.current = null;
    canvasStreamRef.current = null;
    micStreamRef.current = null;

    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => undefined);
    }
    audioCtxRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  useEffect(() => {
    return () => {
      if (recordedVideo?.url) {
        URL.revokeObjectURL(recordedVideo.url);
      }
    };
  }, [recordedVideo]);

  const stopRecording = useCallback(() => {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.requestData();
      } catch {
        // ignore requestData errors
      }
      mr.stop();
    } else {
      cleanupStreams();
      setStatus('idle');
    }
  }, [cleanupStreams]);

  const acquireMicStream = async (): Promise<{
    stream: MediaStream | null;
    notice: { text: string; showOpenTab?: boolean } | null;
  }> => {
    if (!includeMic || !navigator.mediaDevices?.getUserMedia) {
      return { stream: null, notice: null };
    }
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      return { stream: micStream, notice: null };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      const blockedByPolicy =
        msg.includes('policy') || msg.includes('disallowed') || (isRunningInIframe() && name === 'NotAllowedError');

      if (blockedByPolicy) {
        return {
          stream: null,
          notice: {
            text: 'প্রিভিউ ফ্রেম মাইক্রোফোন ব্লক করেছে — ৪কে বোর্ড ভিডিও রেকর্ড হচ্ছে। ভয়েসসহ চাইলে অ্যাপটি নতুন ট্যাবে খুলুন।',
            showOpenTab: true,
          },
        };
      }
      if (name === 'NotAllowedError') {
        return {
          stream: null,
          notice: {
            text: 'মাইক্রোফোনের অনুমতি দেওয়া হয়নি — শুধুমাত্র ৪কে ভিডিও রেকর্ড হচ্ছে।',
            showOpenTab: isRunningInIframe(),
          },
        };
      }
      return {
        stream: null,
        notice: {
          text: 'কোনো মাইক্রোফোন পাওয়া যায়নি — শুধুমাত্র ৪কে বোর্ড ভিডিও রেকর্ড হচ্ছে।',
        },
      };
    }
  };

  const startBoardCompositorVideo = async (preset: QualityPreset): Promise<{
    videoTrack: MediaStreamTrack;
    resLabel: string;
  }> => {
    const stageEl = boardStageRef?.current;
    if (!stageEl) {
      throw new Error('স্মার্টবোর্ড স্টেজ পাওয়া যায়নি।');
    }

    targetWidthRef.current = preset.width;
    const compCanvas = document.createElement('canvas');
    compCanvas.width = preset.width;
    compCanvas.height = preset.height;
    const ctx = compCanvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('৪কে ক্যানভাস তৈরি করা যায়নি।');
    }

    // Initial background snapshot before recorder starts so frame 1 is sharp
    cachedBgCanvasRef.current = await renderStageBackgroundCanvas(
      stageEl,
      boardBgHexRef.current,
      preset.width
    );

    // Watch DOM text/answer/layout mutations inside stage (debounced so writing never lags)
    const obs = new MutationObserver((mutations) => {
      const hasDomChange = mutations.some((m) => !(m.target instanceof HTMLCanvasElement));
      if (!hasDomChange) return;
      if (snapshotTimerRef.current !== null) {
        window.clearTimeout(snapshotTimerRef.current);
      }
      snapshotTimerRef.current = window.setTimeout(() => {
        scheduleBoardBgRefresh();
      }, 160);
    });
    obs.observe(stageEl, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
    observerRef.current = obs;

    // Track pen/pointer movement inside stage without any React re-renders
    const onPointerMove = (e: PointerEvent) => {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerRef.current.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      pointerRef.current.y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      pointerRef.current.active = true;
    };
    const onPointerDown = (e: PointerEvent) => {
      onPointerMove(e);
      pointerRef.current.pressed = true;
    };
    const onPointerUp = () => {
      pointerRef.current.pressed = false;
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
      pointerRef.current.pressed = false;
    };
    stageEl.addEventListener('pointermove', onPointerMove, { passive: true });
    stageEl.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    stageEl.addEventListener('pointerleave', onPointerLeave, { passive: true });
    pointerCleanupRef.current = () => {
      stageEl.removeEventListener('pointermove', onPointerMove);
      stageEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      stageEl.removeEventListener('pointerleave', onPointerLeave);
    };

    const paintFrame = () => {
      const W = compCanvas.width;
      const H = compCanvas.height;
      ctx.fillStyle = boardBgHexRef.current || '#0F241D';
      ctx.fillRect(0, 0, W, H);

      const bg = cachedBgCanvasRef.current;
      let drawX = 0;
      let drawY = 0;
      let drawW = W;
      let drawH = H;

      if (bg && bg.width > 0 && bg.height > 0) {
        const scale = Math.min(W / bg.width, H / bg.height);
        drawW = Math.round(bg.width * scale);
        drawH = Math.round(bg.height * scale);
        drawX = Math.round((W - drawW) / 2);
        drawY = Math.round((H - drawH) / 2);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bg, drawX, drawY, drawW, drawH);
      }

      // Composite live Epic Pen strokes directly on GPU (<0.5ms)
      const pen = penCanvasRef?.current;
      if (pen && pen.width > 0 && pen.height > 0) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(pen, drawX, drawY, drawW, drawH);
      }

      // Draw crisp live pointer / pen spotlight dot
      const ptr = pointerRef.current;
      if (ptr.active) {
        const px = drawX + ptr.x * drawW;
        const py = drawY + ptr.y * drawH;
        const radius = Math.max(10, Math.round(W / 240));

        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, ptr.pressed ? radius * 1.45 : radius * 1.15, 0, Math.PI * 2);
        ctx.fillStyle = ptr.pressed ? 'rgba(250, 204, 21, 0.28)' : 'rgba(56, 189, 248, 0.22)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(px, py, Math.max(5, radius * 0.48), 0, Math.PI * 2);
        ctx.fillStyle = ptr.pressed ? '#FACC15' : '#38BDF8';
        ctx.fill();
        ctx.lineWidth = Math.max(2, Math.round(radius * 0.2));
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.restore();
      }
    };

    paintFrame();
    const frameIntervalMs = 1000 / preset.fps;
    let lastDrawTs = performance.now();

    const tick = (now: number) => {
      if (mediaRecorderRef.current?.state !== 'paused' && now - lastDrawTs >= frameIntervalMs - 1) {
        lastDrawTs = now;
        paintFrame();
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);

    const stream = compCanvas.captureStream(preset.fps);
    canvasStreamRef.current = stream;
    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack) {
      throw new Error('বোর্ড ভিডিও স্ট্রিম শুরু করা যায়নি।');
    }

    const resTag =
      preset.width >= 3200
        ? `4K (${preset.width}×${preset.height})`
        : preset.width >= 2300
          ? `2K (${preset.width}×${preset.height})`
          : `${preset.width}×${preset.height}`;

    return { videoTrack, resLabel: resTag };
  };

  const startRecording = async () => {
    if (status !== 'idle') return;
    setInfoNotice(null);
    setMenuOpen(false);

    const preset = QUALITY_PRESETS.find((p) => p.id === qualityId) ?? QUALITY_PRESETS[0];
    setStatus('starting');

    try {
      let videoTrack: MediaStreamTrack | null = null;
      let displayAudioTracks: MediaStreamTrack[] = [];
      let detectedLabel = '4K';
      let fallbackNotice: { text: string; showOpenTab?: boolean } | null = null;

      const tryScreenShare = captureMode === 'screen' || !boardStageRef?.current;

      if (tryScreenShare) {
        if (!navigator.mediaDevices?.getDisplayMedia) {
          if (boardStageRef?.current) {
            const res = await startBoardCompositorVideo(preset);
            videoTrack = res.videoTrack;
            detectedLabel = res.resLabel;
          } else {
            throw new Error('এই ব্রাউজারে স্ক্রিন রেকর্ড সমর্থিত নয়।');
          }
        } else {
          try {
            const displayConstraints = {
              video: {
                width: { ideal: preset.width, max: 3840 },
                height: { ideal: preset.height, max: 2160 },
                frameRate: { ideal: preset.fps, max: preset.fps },
                cursor: 'always',
              },
              audio: true,
              preferCurrentTab: true,
            } as DisplayMediaStreamOptions;

            const displayStream = await navigator.mediaDevices.getDisplayMedia(displayConstraints);
            displayStreamRef.current = displayStream;
            videoTrack = displayStream.getVideoTracks()[0] ?? null;
            displayAudioTracks = displayStream.getAudioTracks();

            if (videoTrack) {
              if ('contentHint' in videoTrack) {
                try {
                  videoTrack.contentHint = 'detail';
                } catch {
                  // ignore
                }
              }
              const s = videoTrack.getSettings();
              const capW = s.width || preset.width;
              const capH = s.height || preset.height;
              detectedLabel =
                capW >= 3200 ? `4K (${capW}×${capH})` : capW >= 2300 ? `2K (${capW}×${capH})` : `${capW}×${capH}`;
            }
          } catch (screenErr) {
            const errName = screenErr instanceof Error ? screenErr.name : '';
            const errMsg = screenErr instanceof Error ? screenErr.message.toLowerCase() : '';
            const policyBlocked =
              errMsg.includes('policy') ||
              errMsg.includes('disallowed') ||
              (isRunningInIframe() && errName === 'NotAllowedError');

            // Seamless fallback to Built-in 4K Smartboard Compositor if screen share is policy-blocked
            if (boardStageRef?.current && policyBlocked) {
              const res = await startBoardCompositorVideo(preset);
              videoTrack = res.videoTrack;
              detectedLabel = res.resLabel;
              fallbackNotice = {
                text: 'প্রিভিউ ফ্রেম পুরো স্ক্রিন শেয়ার ব্লক করেছে — সরাসরি ৪কে স্মার্টবোর্ড রেকর্ডিং চালু হয়েছে!',
                showOpenTab: true,
              };
            } else {
              throw screenErr;
            }
          }
        }
      } else {
        // Direct 4K Smartboard Board + Pen + Cursor Compositor (works inside iframes too!)
        const res = await startBoardCompositorVideo(preset);
        videoTrack = res.videoTrack;
        detectedLabel = res.resLabel;
      }

      if (!videoTrack) {
        throw new Error('ভিডিও স্ট্রিম পাওয়া যায়নি।');
      }

      resLabelRef.current = detectedLabel;
      setActualResLabel(detectedLabel);

      // Acquire Microphone Voice Stream (never crashes recording if mic is blocked/unavailable)
      const micResult = await acquireMicStream();
      const micStream = micResult.stream;
      micStreamRef.current = micStream;

      const noticeToShow = micResult.notice || fallbackNotice;
      if (noticeToShow) {
        setInfoNotice(noticeToShow);
      }

      // Mix System Audio + Microphone Voice cleanly into a single audio track
      const combinedTracks: MediaStreamTrack[] = [videoTrack];
      const micAudioTracks = micStream?.getAudioTracks() ?? [];

      if (displayAudioTracks.length > 0 && micAudioTracks.length > 0) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const dest = ctx.createMediaStreamDestination();

        const sysSrc = ctx.createMediaStreamSource(new MediaStream(displayAudioTracks));
        const sysGain = ctx.createGain();
        sysGain.gain.value = 0.85;
        sysSrc.connect(sysGain).connect(dest);

        const micSrc = ctx.createMediaStreamSource(new MediaStream(micAudioTracks));
        const micGain = ctx.createGain();
        micGain.gain.value = 1.15;
        micSrc.connect(micGain).connect(dest);

        dest.stream.getAudioTracks().forEach((t) => combinedTracks.push(t));
      } else if (micAudioTracks.length > 0) {
        combinedTracks.push(micAudioTracks[0]);
      } else if (displayAudioTracks.length > 0) {
        combinedTracks.push(displayAudioTracks[0]);
      }

      const hasAudioTrack = combinedTracks.length > 1;
      const finalStream = new MediaStream(combinedTracks);
      const { mimeType, ext } = pickSupportedMimeType(hasAudioTrack);
      extRef.current = ext;

      const options: MediaRecorderOptions = {
        videoBitsPerSecond: preset.videoBitsPerSecond,
        ...(hasAudioTrack ? { audioBitsPerSecond: 192_000 } : {}),
        ...(mimeType ? { mimeType } : {}),
      };

      const recorder = new MediaRecorder(finalStream, options);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);
      setMicMuted(false);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const recordedType = recorder.mimeType || mimeType || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: recordedType });
        chunksRef.current = [];
        cleanupStreams();
        setStatus('idle');

        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const safeTitle = (classTitle || 'smartboard-class')
            .replace(/[^\p{L}\p{N}\s_-]/gu, '')
            .trim()
            .replace(/\s+/g, '-')
            .slice(0, 40);
          const now = new Date();
          const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
            now.getDate()
          ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}-${String(
            now.getMinutes()
          ).padStart(2, '0')}`;
          const fileName = `${safeTitle || 'smartboard-class'}-${stamp}.${extRef.current}`;

          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);

          setRecordedVideo((prev) => {
            if (prev?.url) URL.revokeObjectURL(prev.url);
            return {
              url,
              fileName,
              sizeBytes: blob.size,
              durationSec: elapsedRef.current,
              resLabel: resLabelRef.current,
            };
          });
        }
      };

      videoTrack.onended = () => {
        stopRecording();
      };

      // Flush encoded chunks every 3s to eliminate memory spikes & stop-time freeze
      recorder.start(3000);
      setStatus('recording');

      timerRef.current = window.setInterval(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          elapsedRef.current += 1;
          setElapsedSec(elapsedRef.current);
        }
      }, 1000);
    } catch (err) {
      cleanupStreams();
      setStatus('idle');
      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (name === 'NotAllowedError') {
        if (msg.includes('policy') || msg.includes('disallowed') || isRunningInIframe()) {
          setInfoNotice({
            text: 'প্রিভিউ ফ্রেম স্ক্রিন শেয়ারের অনুমতি আটকে দিয়েছে। "বোর্ড সরাসরি 4K" সিলেক্ট করুন অথবা অ্যাপটি নতুন ট্যাবে খুলুন।',
            showOpenTab: true,
          });
        } else {
          setInfoNotice({
            text: 'স্ক্রিন শেয়ার বাতিল বা অনুমতি দেওয়া হয়নি।',
          });
        }
      } else {
        setInfoNotice({
          text:
            err instanceof Error && err.message
              ? err.message
              : 'রেকর্ড শুরু করা যায়নি — "বোর্ড সরাসরি 4K" ব্যবহার করে দেখুন।',
          showOpenTab: isRunningInIframe(),
        });
      }
    }
  };

  const togglePause = () => {
    const mr = mediaRecorderRef.current;
    if (!mr) return;
    if (mr.state === 'recording') {
      mr.pause();
      setStatus('paused');
    } else if (mr.state === 'paused') {
      mr.resume();
      setStatus('recording');
    }
  };

  const toggleMicMute = () => {
    const tracks = micStreamRef.current?.getAudioTracks() ?? [];
    if (tracks.length === 0) return;
    const nextMuted = !micMuted;
    tracks.forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  };

  const currentPreset = QUALITY_PRESETS.find((p) => p.id === qualityId) ?? QUALITY_PRESETS[0];

  return (
    <div ref={menuRef} className="relative inline-flex items-center gap-1">
      {status === 'idle' || status === 'starting' ? (
        <div className="inline-flex items-center rounded-lg border border-rose-500/45 bg-rose-600/15 overflow-hidden">
          <button
            type="button"
            disabled={status === 'starting'}
            onClick={startRecording}
            title="স্মার্টবোর্ড ক্লাস 4K + ভয়েস সহ রেকর্ড শুরু করুন"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-rose-300 hover:bg-rose-600 hover:text-white disabled:opacity-50 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Video className="h-3.5 w-3.5 shrink-0" />
            <span>
              {status === 'starting' ? 'শুরু হচ্ছে...' : `ক্লাস রেকর্ড (${currentPreset.shortLabel})`}
            </span>
          </button>
          <button
            type="button"
            disabled={status === 'starting'}
            onClick={() => setMenuOpen((v) => !v)}
            title="ভিডিও রেজোলিউশন (4K / 2K / 1080p) ও রেকর্ড মোড"
            className="px-1.5 py-1 border-l border-rose-500/35 text-rose-300 hover:bg-rose-600/30 cursor-pointer"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="inline-flex items-center gap-1 rounded-lg border border-rose-500 bg-rose-950/90 px-2 py-1 text-xs shadow-lg">
          <span
            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
              status === 'recording' ? 'bg-rose-500 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <span className="font-mono font-bold text-white tabular-nums whitespace-nowrap">
            {formatDurationBn(elapsedSec)}
          </span>
          <span className="hidden xl:inline text-[10px] font-semibold text-rose-200/90 whitespace-nowrap">
            {actualResLabel.split(' ')[0]}
          </span>

          {micStreamRef.current && (
            <button
              type="button"
              onClick={toggleMicMute}
              title={micMuted ? 'ভয়েস চালু করুন' : 'ভয়েস মিউট করুন'}
              className={`rounded p-1 cursor-pointer ${
                micMuted ? 'bg-rose-600/50 text-rose-200' : 'text-emerald-300 hover:bg-white/10'
              }`}
            >
              {micMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={togglePause}
            title={status === 'paused' ? 'আবার চালু করুন' : 'বিরতি (Pause)'}
            className="rounded p-1 text-amber-300 hover:bg-white/10 cursor-pointer"
          >
            {status === 'paused' ? (
              <Play className="h-3.5 w-3.5" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={stopRecording}
            title="রেকর্ড থামান এবং ভিডিও সেভ করুন"
            className="inline-flex items-center gap-1 rounded bg-rose-600 hover:bg-rose-700 px-2 py-0.5 text-[11px] font-bold text-white whitespace-nowrap cursor-pointer"
          >
            <Square className="h-3 w-3 fill-current" />
            <span>সেভ</span>
          </button>
        </div>
      )}

      {/* Quality, Capture Mode & Mic Popover */}
      {menuOpen && status === 'idle' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-0 top-full mt-2 z-50 w-80 rounded-xl border border-white/20 bg-[#0F172A]/98 p-3 text-xs text-slate-100 shadow-2xl backdrop-blur-xl space-y-2.5"
        >
          <p className="font-bold text-rose-300 flex items-center gap-1.5">
            <Video className="h-3.5 w-3.5" />
            <span>স্মার্টবোর্ড ক্লাস রেকর্ডার</span>
          </p>

          {canDirectBoardCapture && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setCaptureMode('board')}
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 font-semibold cursor-pointer ${
                  captureMode === 'board'
                    ? 'border-[#00A8D8] bg-[#00A8D8]/20 text-white'
                    : 'border-white/10 bg-black/25 text-slate-300 hover:border-white/30'
                }`}
              >
                <Presentation className="h-3.5 w-3.5 shrink-0" />
                <span>বোর্ড সরাসরি 4K</span>
              </button>
              <button
                type="button"
                onClick={() => setCaptureMode('screen')}
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 font-semibold cursor-pointer ${
                  captureMode === 'screen'
                    ? 'border-[#00A8D8] bg-[#00A8D8]/20 text-white'
                    : 'border-white/10 bg-black/25 text-slate-300 hover:border-white/30'
                }`}
              >
                <Monitor className="h-3.5 w-3.5 shrink-0" />
                <span>পুরো স্ক্রিন শেয়ার</span>
              </button>
            </div>
          )}

          <div className="space-y-1">
            {QUALITY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setQualityId(p.id)}
                className={`w-full flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left cursor-pointer ${
                  qualityId === p.id
                    ? 'border-[#00A859] bg-[#00A859]/20 text-white font-semibold'
                    : 'border-white/10 bg-black/25 text-slate-300 hover:border-white/30'
                }`}
              >
                <span>{p.label}</span>
                {qualityId === p.id && <Check className="h-3.5 w-3.5 text-[#34D399] shrink-0" />}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between rounded-lg border border-white/15 bg-black/25 px-2.5 py-2 cursor-pointer">
            <span className="flex items-center gap-1.5 font-semibold">
              <Mic className="h-3.5 w-3.5 text-emerald-400" />
              <span>মাইক্রোফোন ভয়েস রেকর্ড</span>
            </span>
            <input
              type="checkbox"
              checked={includeMic}
              onChange={(e) => setIncludeMic(e.target.checked)}
              className="accent-[#00A859]"
            />
          </label>

          <button
            type="button"
            onClick={startRecording}
            className="w-full rounded-lg bg-rose-600 hover:bg-rose-700 py-2 font-bold text-white cursor-pointer"
          >
            এখনই {currentPreset.shortLabel} রেকর্ড শুরু করুন
          </button>
        </div>
      )}

      {/* Non-blocking Notice Banner (with 1-click Open in Standalone Tab if embedded frame blocks mic/screen) */}
      {infoNotice && (
        <div
          data-export-skip="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed bottom-16 right-4 z-[60] max-w-md rounded-xl border border-amber-400/50 bg-[#1A1307]/95 px-3.5 py-2.5 text-xs text-amber-100 shadow-2xl space-y-2"
        >
          <div className="flex items-start gap-2">
            <span className="flex-1 leading-relaxed">{infoNotice.text}</span>
            <button
              type="button"
              onClick={() => setInfoNotice(null)}
              className="text-amber-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {infoNotice.showOpenTab && (
            <a
              href={typeof window !== 'undefined' ? window.location.href : '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008E4B] px-3 py-1 font-bold text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>ভয়েসসহ রেকর্ডের জন্য নতুন ট্যাবে খুলুন</span>
            </a>
          )}
        </div>
      )}

      {/* Recorded Video Instant Playback & Download Modal */}
      {recordedVideo && (
        <div
          data-export-skip="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-white/20 bg-[#0F172A] text-slate-100 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/15 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-emerald-300">
                  ক্লাস ভিডিও প্রস্তুত ও সেভ হয়েছে!
                </h3>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {recordedVideo.resLabel} · সময়: {formatDurationBn(recordedVideo.durationSec)} · সাইজ:{' '}
                  {formatBytesBn(recordedVideo.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRecordedVideo(null)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <video
                src={recordedVideo.url}
                controls
                playsInline
                className="w-full max-h-[55vh] rounded-xl bg-black border border-white/15"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRecordedVideo(null)}
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10 cursor-pointer"
                >
                  বন্ধ করুন
                </button>
                <a
                  href={recordedVideo.url}
                  download={recordedVideo.fileName}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A859] hover:bg-[#008E4B] px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>আবার ডাউনলোড করুন</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
