import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { toBanglaDigits } from '../../lib/bn';
import { renderMathInlineHtml } from '../../lib/richText';
import { SLIDE_COLORFUL_PALETTE, SLIDE_TEMPLATES } from '../../services/slideService';
import {
  DEFAULT_APPEARANCE,
  type SlideAppearanceSettings,
  type ViewDeviceMode,
} from '../editor/smartboardPenTypes';
import { IllustratorOverlay } from './IllustratorOverlay';
import type {
  SlideAspectRatio,
  SlideBlockTransform,
  SlideCanvasElement,
  SlideDeckConfig,
  SlideItem,
} from '../../types/domain';

export const CANONICAL_SLIDE_DIMENSIONS: Record<
  SlideAspectRatio,
  { width: number; height: number }
> = {
  '16:9': { width: 1280, height: 720 },
  '16:10': { width: 1280, height: 800 },
  '4:3': { width: 1200, height: 900 },
};

export function getSlideAspectClass(ratio: SlideAspectRatio): string {
  if (ratio === '16:10') return 'aspect-[16/10]';
  if (ratio === '4:3') return 'aspect-[4/3]';
  return 'aspect-video';
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 3 && clean.length !== 6) return false;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

interface ScaledSlideFrameProps {
  aspectRatio: SlideAspectRatio;
  children: React.ReactNode;
  className?: string;
}

/**
 * Scales a canonical 1280×720 (or 1280×800 / 1200×900) slide stage smoothly
 * into any container width (thumbnails, mobile, studio pane, fullscreen board, or print),
 * guaranteeing 100% responsive layout with zero font collisions or clipping.
 */
export function ScaledSlideFrame({
  aspectRatio,
  children,
  className = '',
}: ScaledSlideFrameProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const dim = CANONICAL_SLIDE_DIMENSIONS[aspectRatio];
  const [scale, setScale] = useState<number>(0.5);

  const measure = () => {
    const el = hostRef.current;
    if (!el) return;
    const w = el.getBoundingClientRect().width;
    if (w > 0) {
      setScale(w / dim.width);
    }
  };

  useLayoutEffect(() => {
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dim.width, aspectRatio]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dim.width, aspectRatio]);

  return (
    <div
      ref={hostRef}
      className={`relative w-full overflow-hidden ${getSlideAspectClass(aspectRatio)} ${className}`}
    >
      <div
        style={{
          width: `${dim.width}px`,
          height: `${dim.height}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
        className="absolute top-0 left-0"
      >
        {children}
      </div>
    </div>
  );
}

export interface SlideCanvasViewProps {
  slide: SlideItem;
  config: SlideDeckConfig;
  slideNumber: number;
  totalSlides: number;
  exportMode?: boolean;
  /** Non-scaled adaptive device width used inside Fullscreen Smartboard Mobile/Tab preview */
  adaptiveDeviceMode?: ViewDeviceMode | null;
  smartAppearance?: SlideAppearanceSettings;
  revealAnswer?: boolean;
  showExplanation?: boolean;
  illustratorEditMode?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (id: string | null) => void;
  onUpdateElement?: (id: string, patch: Partial<SlideCanvasElement>) => void;
  onDuplicateElement?: (id: string) => void;
  onDeleteElement?: (id: string) => void;
  onUpdateBlockTransform?: (blockId: string, patch: Partial<SlideBlockTransform> | null) => void;
  onDuplicateBlock?: (blockId: string) => void;
  onDeleteBlock?: (blockId: string) => void;
  onUpdateSlideInline?: (patch: Partial<SlideItem>) => void;
  onUpdateConfigInline?: (patch: Partial<SlideDeckConfig>) => void;
}

interface ActiveBlockDrag {
  blockId: string;
  mode: 'move' | 'resize';
  startClientX: number;
  startClientY: number;
  origDx: number;
  origDy: number;
  origW: number;
  rectW: number;
  rectH: number;
  moved: boolean;
}

function mapFontWeight(w?: SlideBlockTransform['fontWeight']): React.CSSProperties['fontWeight'] {
  if (w === 'normal') return 400;
  if (w === 'semibold') return 600;
  if (w === 'bold') return 700;
  if (w === 'extrabold') return 800;
  return undefined;
}

export function SlideCanvasView({
  slide,
  config,
  slideNumber,
  totalSlides,
  exportMode = false,
  adaptiveDeviceMode = null,
  smartAppearance,
  revealAnswer = false,
  showExplanation = false,
  illustratorEditMode = false,
  selectedElementId = null,
  onSelectElement,
  onUpdateElement,
  onDuplicateElement,
  onDeleteElement,
  onUpdateBlockTransform,
  onDuplicateBlock,
  onDeleteBlock,
  onUpdateSlideInline,
  onUpdateConfigInline,
}: SlideCanvasViewProps) {
  const canvasRootRef = useRef<HTMLDivElement>(null);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const dragRef = useRef<ActiveBlockDrag | null>(null);
  const onUpdateBlockTransformRef = useRef(onUpdateBlockTransform);
  onUpdateBlockTransformRef.current = onUpdateBlockTransform;

  const interactive = illustratorEditMode && !exportMode;
  const canonicalDim = CANONICAL_SLIDE_DIMENSIONS[config.aspectRatio];
  const isAdaptiveNarrow = adaptiveDeviceMode === 'mobile' || adaptiveDeviceMode === 'tab';
  const isMobileSim = adaptiveDeviceMode === 'mobile';

  const [adaptiveDims, setAdaptiveDims] = useState<{ width: number; height: number }>({
    width: canonicalDim.width,
    height: canonicalDim.height,
  });

  useEffect(() => {
    if (!isAdaptiveNarrow) return;
    const el = canvasRootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setAdaptiveDims({ width: r.width, height: r.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isAdaptiveNarrow]);

  useEffect(() => {
    if (!interactive) {
      setEditingBlockId(null);
      setSnapGuides({ x: false, y: false });
      dragRef.current = null;
    }
  }, [interactive]);

  useEffect(() => {
    setEditingBlockId(null);
  }, [slide.id]);

  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || !onUpdateBlockTransformRef.current) return;
      const dxScreen = e.clientX - drag.startClientX;
      const dyScreen = e.clientY - drag.startClientY;
      if (!drag.moved && Math.hypot(dxScreen, dyScreen) < 3) return;
      drag.moved = true;

      const dxPct = (dxScreen / drag.rectW) * 100;
      const dyPct = (dyScreen / drag.rectH) * 100;

      if (drag.mode === 'move') {
        let nextDx = Math.max(-75, Math.min(75, drag.origDx + dxPct));
        let nextDy = Math.max(-75, Math.min(75, drag.origDy + dyPct));
        const snapX = Math.abs(nextDx) < 1.2;
        const snapY = Math.abs(nextDy) < 1.2;
        if (snapX) nextDx = 0;
        if (snapY) nextDy = 0;
        setSnapGuides({ x: snapX, y: snapY });
        onUpdateBlockTransformRef.current(drag.blockId, {
          dxPct: Number(nextDx.toFixed(2)),
          dyPct: Number(nextDy.toFixed(2)),
        });
      } else {
        const nextW = Math.max(15, Math.min(100, drag.origW + dxPct));
        onUpdateBlockTransformRef.current(drag.blockId, {
          wPct: Number(nextW.toFixed(2)),
        });
      }
    };

    const handleUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setSnapGuides({ x: false, y: false });
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, []);

  const refDim = isAdaptiveNarrow ? adaptiveDims : canonicalDim;

  const isLightSlide = isLightHexColor(config.customBgColor);
  const templatePreset = useMemo(
    () => SLIDE_TEMPLATES.find((t) => t.id === config.templateId) ?? SLIDE_TEMPLATES[0],
    [config.templateId]
  );
  const slideAccent = slide.highlightColor || config.customAccentColor || templatePreset.accentColor;
  const secondaryAccent = templatePreset.secondaryAccent || '#FACC15';

  const getBgImage = (): string | undefined => {
    if (config.backgroundStyle === 'cyber-grid') {
      return `linear-gradient(rgba(255,255,255,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.055) 1px, transparent 1px), radial-gradient(circle at 50% 45%, ${slideAccent}14, transparent 60%)`;
    }
    if (config.backgroundStyle === 'blueprint') {
      return `linear-gradient(${slideAccent}24 1px, transparent 1px), linear-gradient(90deg, ${slideAccent}24 1px, transparent 1px), linear-gradient(${slideAccent}0E 1px, transparent 1px), linear-gradient(90deg, ${slideAccent}0E 1px, transparent 1px)`;
    }
    if (config.backgroundStyle === 'grid') {
      return `linear-gradient(${slideAccent}16 1px, transparent 1px), linear-gradient(90deg, ${slideAccent}16 1px, transparent 1px)`;
    }
    if (config.backgroundStyle === 'diagonal') {
      return `repeating-linear-gradient(-45deg, ${slideAccent}0D 0px, ${slideAccent}0D 2px, transparent 2px, transparent 28px), radial-gradient(circle at 82% 16%, ${slideAccent}22, transparent 52%)`;
    }
    if (config.backgroundStyle === 'gradient' || config.backgroundStyle === 'molecule') {
      return `radial-gradient(circle at 85% 18%, ${slideAccent}24, transparent 52%), radial-gradient(circle at 12% 86%, ${secondaryAccent}16, transparent 48%)`;
    }
    return undefined;
  };

  const getBgSize = (): string | undefined => {
    if (config.backgroundStyle === 'cyber-grid') return '32px 32px';
    if (config.backgroundStyle === 'blueprint') return '64px 64px, 64px 64px, 16px 16px, 16px 16px';
    if (config.backgroundStyle === 'grid') return '32px 32px';
    return undefined;
  };

  const bgStyle: React.CSSProperties = {
    backgroundColor: config.customBgColor,
    color: config.customTextColor,
    fontFamily: `"${config.fontFamily}", "Inter", "Noto Sans Bengali", sans-serif`,
    backgroundImage: getBgImage(),
    backgroundSize: getBgSize(),
  };

  const useSmart = Boolean(smartAppearance);
  const app = smartAppearance ?? DEFAULT_APPEARANCE;

  const isTitle = slide.kind === 'title';
  const isDivider = slide.kind === 'divider';
  const isSummary = slide.kind === 'summary';
  const isAnswer = slide.kind === 'answer';
  const showCorrect = isAnswer || revealAnswer;
  const showExpBlock = (isAnswer || showExplanation) && Boolean(slide.explanation);

  const showRibbon =
    !isDivider &&
    !isTitle &&
    !isSummary &&
    (config.showTopHeaderRibbon ?? templatePreset.showTopHeaderRibbon);
  const showFrame = config.showQuestionFrame ?? templatePreset.showQuestionFrame;
  const useRightOptions =
    Boolean(config.optionsRightColumn) &&
    !isMobileSim &&
    slide.frameLayout?.optAlign !== 'full' &&
    slide.frameLayout?.optAlign !== 'left' &&
    (slide.options?.length ?? 0) > 0 &&
    !((slide.options ?? []).every((o) => o.text.length <= 16));

  const effectiveColumns = isMobileSim
    ? 1
    : useRightOptions || slide.frameLayout?.optAlign === 'right' || slide.frameLayout?.optAlign === 'left'
      ? 1
      : app.optionColumns === 1
        ? 1
        : app.optionColumns === 2
          ? 2
          : config.layoutMode === 'stacked'
            ? 1
            : 2;

  const hasCustomBoxBg = useSmart && Boolean(app.boxBgColor);
  const customBoxIsLight = hasCustomBoxBg ? isLightHexColor(app.boxBgColor) : isLightSlide;

  const hasCustomQuestionBg = useSmart && Boolean(app.questionBgColor);
  const customQuestionBgIsLight = hasCustomQuestionBg
    ? isLightHexColor(app.questionBgColor)
    : customBoxIsLight;
  const resolvedQuestionTextColor =
    (useSmart && app.questionTextColor) ||
    (hasCustomQuestionBg ? (customQuestionBgIsLight ? '#0F172A' : '#F8FAFC') : undefined);

  const hasCustomOptBg = useSmart && Boolean(app.optionBgColor);
  const customOptIsLight = hasCustomOptBg ? isLightHexColor(app.optionBgColor) : customBoxIsLight;

  const scaleMult = isAdaptiveNarrow ? 1 : 1.18;
  const qFontPx = Math.round((useSmart ? app.questionFontSize : 22) * scaleMult);
  const optFontPx = Math.round((useSmart ? app.optionFontSize : 18) * scaleMult);
  const logoH = Math.min(isMobileSim ? 32 : 52, config.logoSizePx || 42);

  const showFooter =
    !useSmart ||
    app.showHeaderInfo ||
    isTitle ||
    isDivider ||
    isSummary ||
    Boolean(config.footerWatermark);

  const frameStyle = slide.frameLayout;
  const optAlignMode = frameStyle?.optAlign || (useRightOptions ? 'right' : 'full');

  const bodyPadTop =
    useSmart && !isTitle && !isDivider && !isSummary
      ? Math.round(app.boxPaddingTopPx * scaleMult)
      : isMobileSim
        ? 18
        : 28;
  const bodyPadBottom =
    useSmart && !isTitle && !isDivider && !isSummary
      ? Math.round(app.boxPaddingBottomPx * scaleMult)
      : isMobileSim
        ? 18
        : 24;
  const bodyPadX =
    useSmart && !isTitle && !isDivider && !isSummary
      ? Math.round(app.boxPaddingXPx * (isMobileSim ? 0.65 : 1.45))
      : isMobileSim
        ? 16
        : 44;

  const getBlockTransform = (blockId: string): SlideBlockTransform | undefined =>
    slide.boxTransforms?.[blockId];

  const hasBlockTransform = (blockId: string): boolean => {
    const t = getBlockTransform(blockId);
    if (!t) return false;
    return Boolean(
      t.dxPct ||
        t.dyPct ||
        t.wPct ||
        t.fontSizePx ||
        t.fontWeight ||
        t.align ||
        t.color ||
        t.bgColor ||
        t.borderColor ||
        (t.opacity !== undefined && t.opacity !== 1)
    );
  };

  const computeBlockStyle = (
    blockId: string,
    baseStyle?: React.CSSProperties,
    extraTranslatePct?: { x?: number; y?: number }
  ): React.CSSProperties => {
    const t = getBlockTransform(blockId);
    const totalX = (t?.dxPct || 0) + (extraTranslatePct?.x || 0);
    const totalY = (t?.dyPct || 0) + (extraTranslatePct?.y || 0);
    const translateStr =
      totalX !== 0 || totalY !== 0
        ? `translate(${Math.round((totalX / 100) * refDim.width)}px, ${Math.round(
            (totalY / 100) * refDim.height
          )}px)`
        : baseStyle?.transform;

    return {
      ...baseStyle,
      ...(translateStr ? { transform: translateStr } : {}),
      ...(t?.wPct !== undefined ? { width: `${t.wPct}%` } : {}),
      ...(t?.fontSizePx !== undefined ? { fontSize: `${t.fontSizePx}px` } : {}),
      ...(t?.fontWeight ? { fontWeight: mapFontWeight(t.fontWeight) } : {}),
      ...(t?.align ? { textAlign: t.align } : {}),
      ...(t?.color ? { color: t.color } : {}),
      ...(t?.bgColor ? { backgroundColor: t.bgColor } : {}),
      ...(t?.borderColor ? { borderColor: t.borderColor } : {}),
      ...(t?.opacity !== undefined ? { opacity: t.opacity } : {}),
    };
  };

  const renderInteractiveWrapper = (opts: {
    blockId: string;
    label: string;
    editable?: boolean;
    resizable?: boolean;
    defaultWPct?: number;
    toolbarPlacement?: 'top' | 'bottom';
    extraToolbar?: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
    extraTranslatePct?: { x?: number; y?: number };
    children: (isEditing: boolean, finishEdit: () => void) => React.ReactNode;
  }) => {
    const {
      blockId,
      label,
      editable = false,
      resizable = true,
      defaultWPct = 100,
      toolbarPlacement = 'top',
      extraToolbar,
      className = '',
      style,
      extraTranslatePct,
      children,
    } = opts;

    const tr = getBlockTransform(blockId);
    if (tr?.hidden) return null;

    const isSelected = interactive && selectedElementId === blockId;
    const isEditing = interactive && editingBlockId === blockId;
    const canReset = hasBlockTransform(blockId);

    const startMoveDrag = (e: React.PointerEvent<HTMLElement>) => {
      if (!interactive || isEditing) return;
      e.stopPropagation();
      onSelectElement?.(blockId);
      const rootRect = canvasRootRef.current?.getBoundingClientRect();
      if (!rootRect || rootRect.width <= 0 || rootRect.height <= 0) return;
      dragRef.current = {
        blockId,
        mode: 'move',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origDx: tr?.dxPct || 0,
        origDy: tr?.dyPct || 0,
        origW: tr?.wPct ?? defaultWPct,
        rectW: rootRect.width,
        rectH: rootRect.height,
        moved: false,
      };
    };

    const startResizeDrag = (e: React.PointerEvent<HTMLElement>) => {
      if (!interactive || isEditing) return;
      e.stopPropagation();
      const rootRect = canvasRootRef.current?.getBoundingClientRect();
      if (!rootRect || rootRect.width <= 0 || rootRect.height <= 0) return;
      dragRef.current = {
        blockId,
        mode: 'resize',
        startClientX: e.clientX,
        startClientY: e.clientY,
        origDx: tr?.dxPct || 0,
        origDy: tr?.dyPct || 0,
        origW: tr?.wPct ?? defaultWPct,
        rectW: rootRect.width,
        rectH: rootRect.height,
        moved: true,
      };
    };

    const finishEdit = () => setEditingBlockId(null);

    return (
      <div
        onPointerDown={startMoveDrag}
        onDoubleClick={(e) => {
          if (!interactive || !editable) return;
          e.stopPropagation();
          onSelectElement?.(blockId);
          setEditingBlockId(blockId);
        }}
        style={computeBlockStyle(blockId, style, extraTranslatePct)}
        className={`${className} ${
          interactive
            ? isEditing
              ? 'relative z-30 ring-2 ring-[#00D2FF]'
              : isSelected
                ? 'relative z-30 cursor-move ring-2 ring-[#00D2FF] shadow-[0_0_0_2px_rgba(0,210,255,0.2)]'
                : 'relative cursor-move hover:ring-1 hover:ring-[#00D2FF]/65'
            : ''
        }`}
      >
        {children(isEditing, finishEdit)}

        {isSelected && !isEditing && (
          <>
            <div
              data-export-skip="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className={`absolute ${
                toolbarPlacement === 'bottom' ? 'top-full mt-1.5' : '-top-8'
              } right-0 z-40 flex items-center gap-1 rounded-md bg-[#0B1220]/95 border border-[#00D2FF]/75 px-2 py-0.5 shadow-xl whitespace-nowrap`}
            >
              <span className="text-[10px] font-bold text-[#7DD3FC] pr-1 border-r border-white/15">
                {label}
              </span>
              {editable && (
                <button
                  type="button"
                  onClick={() => setEditingBlockId(blockId)}
                  title="টেক্সট এডিট (ডাবল-ক্লিক)"
                  className="inline-flex items-center gap-0.5 px-1 py-0.5 text-[11px] font-semibold text-sky-300 hover:text-white cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>এডিট</span>
                </button>
              )}
              {extraToolbar}
              {onDuplicateBlock && (
                <button
                  type="button"
                  onClick={() => onDuplicateBlock(blockId)}
                  title="কপি / ডুপ্লিকেট"
                  className="inline-flex items-center gap-0.5 px-1 py-0.5 text-[11px] font-semibold text-emerald-300 hover:text-white cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  <span>কপি</span>
                </button>
              )}
              {canReset && onUpdateBlockTransform && (
                <button
                  type="button"
                  onClick={() => onUpdateBlockTransform(blockId, null)}
                  title="পজিশন ও সাইজ রিসেট"
                  className="p-0.5 text-amber-300 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
              {onDeleteBlock && (
                <button
                  type="button"
                  onClick={() => onDeleteBlock(blockId)}
                  title="মুছুন / লুকান"
                  className="p-0.5 text-slate-300 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>

            {resizable && (
              <div
                data-export-skip="true"
                onPointerDown={startResizeDrag}
                title="প্রস্থ পরিবর্তন (Resize)"
                className="absolute -bottom-1.5 -right-1.5 z-40 h-3.5 w-3.5 rounded-sm border border-white bg-[#00D2FF] cursor-nwse-resize shadow"
              />
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div
      ref={canvasRootRef}
      style={bgStyle}
      onPointerDown={(e) => {
        if (!interactive) return;
        if (e.target === canvasRootRef.current) {
          onSelectElement?.(null);
          setEditingBlockId(null);
        }
      }}
      className="relative w-full h-full overflow-hidden flex flex-col select-none"
    >
      {/* Center Drag Alignment Snap Guides */}
      {interactive && snapGuides.x && (
        <div
          data-export-skip="true"
          className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-40 w-[1.5px] bg-[#00D2FF]/80"
        />
      )}
      {interactive && snapGuides.y && (
        <div
          data-export-skip="true"
          className="pointer-events-none absolute left-0 right-0 top-1/2 z-40 h-[1.5px] bg-[#00D2FF]/80"
        />
      )}

      {/* Decorative Molecule Hexagons for cyber-grid / molecule templates */}
      {(config.backgroundStyle === 'cyber-grid' || config.backgroundStyle === 'molecule') && (
        <svg
          aria-hidden="true"
          viewBox="0 0 1280 720"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
        >
          <g stroke={slideAccent} strokeWidth="2.5" fill="none" transform="translate(1110, 28)">
            <polygon points="48,0 92,25 92,75 48,100 4,75 4,25" />
            <polygon points="92,75 136,100 136,150 92,175 48,150 48,100" />
            <circle cx="48" cy="0" r="5" fill="#F8FAFC" />
            <circle cx="92" cy="75" r="5" fill="#F8FAFC" />
            <circle cx="4" cy="75" r="5" fill="#F8FAFC" />
          </g>
          <g stroke={secondaryAccent} strokeWidth="2.5" fill="none" transform="translate(18, 520)">
            <polygon points="42,0 80,22 80,66 42,88 4,66 4,22" />
            <polygon points="80,66 118,88 118,132 80,154 42,132 42,88" />
            <circle cx="42" cy="0" r="5" fill="#F8FAFC" />
            <circle cx="80" cy="66" r="5" fill="#F8FAFC" />
          </g>
        </svg>
      )}

      {/* Top Studio Header Ribbon */}
      {showRibbon ? (
        <div
          style={{
            backgroundColor: templatePreset.headerRibbonBg,
            borderBottom: `2px solid ${slideAccent}88`,
          }}
          className={`relative z-10 shrink-0 flex items-center justify-between gap-4 ${
            isMobileSim ? 'h-[46px] px-3.5' : 'h-[58px] px-8'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {config.leftLogoUrl &&
              renderInteractiveWrapper({
                blockId: 'block:left-logo',
                label: 'বাম লোগো',
                editable: false,
                resizable: false,
                toolbarPlacement: 'bottom',
                className: 'rounded',
                children: () => (
                  <img
                    src={config.leftLogoUrl}
                    alt="Left Logo"
                    draggable={false}
                    style={{ height: `${logoH}px` }}
                    className="w-auto max-w-[170px] object-contain shrink-0 pointer-events-none"
                  />
                ),
              })}
          </div>

          {!isMobileSim &&
            renderInteractiveWrapper({
              blockId: 'block:ribbon-text',
              label: 'হেডার রিবন',
              editable: Boolean(onUpdateConfigInline),
              resizable: true,
              defaultWPct: 40,
              toolbarPlacement: 'bottom',
              style: {
                backgroundColor: config.customBgColor,
                borderColor: `${slideAccent}99`,
              },
              className:
                'flex items-center justify-center border-x-2 border-b px-6 py-1.5 rounded-b-xl text-[15px] font-bold tracking-wide text-white/95 max-w-[520px] shadow-sm',
              children: (isEditing, finishEdit) =>
                isEditing ? (
                  <input
                    autoFocus
                    data-export-skip="true"
                    value={config.headerRibbonText ?? ''}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onUpdateConfigInline?.({ headerRibbonText: e.target.value })}
                    onBlur={finishEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' || e.key === 'Enter') {
                        e.stopPropagation();
                        finishEdit();
                      }
                    }}
                    className="w-full min-w-[200px] bg-black/55 rounded px-2 py-0.5 text-center text-white outline-none ring-1 ring-[#00D2FF]"
                  />
                ) : (
                  <span className="truncate">
                    {config.headerRibbonText || slide.title || config.title}
                  </span>
                ),
            })}

          <div className="flex items-center gap-2 min-w-0 justify-end">
            {config.rightLogoUrl &&
              renderInteractiveWrapper({
                blockId: 'block:right-logo',
                label: 'ডান লোগো',
                editable: false,
                resizable: false,
                toolbarPlacement: 'bottom',
                className: 'rounded',
                children: () => (
                  <img
                    src={config.rightLogoUrl}
                    alt="Right Logo"
                    draggable={false}
                    style={{ height: `${logoH}px` }}
                    className="w-auto max-w-[170px] object-contain shrink-0 pointer-events-none"
                  />
                ),
              })}
          </div>
        </div>
      ) : (
        <div
          className="relative z-10 shrink-0 h-1.5 w-full"
          style={{ backgroundColor: slideAccent }}
        />
      )}

      {/* Main Slide Body */}
      <div
        onPointerDown={(e) => {
          if (interactive && e.target === e.currentTarget) {
            onSelectElement?.(null);
            setEditingBlockId(null);
          }
        }}
        style={{
          paddingTop: `${isTitle || isDivider || isSummary ? (isMobileSim ? 24 : 28) : bodyPadTop}px`,
          paddingBottom: `${isTitle || isDivider || isSummary ? (isMobileSim ? 24 : 28) : bodyPadBottom}px`,
          paddingLeft: `${isTitle || isDivider || isSummary ? (isMobileSim ? 20 : 56) : bodyPadX}px`,
          paddingRight: `${isTitle || isDivider || isSummary ? (isMobileSim ? 20 : 56) : bodyPadX}px`,
        }}
        className={`relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden ${
          isTitle || isDivider || isSummary
            ? 'justify-center items-center text-center'
            : useSmart && app.layoutMode === 'compact'
              ? 'justify-start'
              : 'justify-between'
        }`}
      >
        {isTitle ? (
          <div
            onPointerDown={(e) => {
              if (interactive && e.target === e.currentTarget) {
                onSelectElement?.(null);
                setEditingBlockId(null);
              }
            }}
            className="my-auto flex flex-col items-center justify-center text-center gap-4 max-w-[1000px] mx-auto w-full"
          >
            {(config.leftLogoUrl || config.rightLogoUrl) && (
              <div className="flex items-center justify-center gap-5 shrink-0">
                {config.leftLogoUrl &&
                  renderInteractiveWrapper({
                    blockId: 'block:left-logo',
                    label: 'বাম লোগো',
                    resizable: false,
                    toolbarPlacement: 'bottom',
                    className: 'rounded',
                    children: () => (
                      <img
                        src={config.leftLogoUrl}
                        alt="Brand 1"
                        draggable={false}
                        style={{ height: `${Math.min(58, Math.round(logoH * 1.15))}px` }}
                        className="w-auto object-contain pointer-events-none"
                      />
                    ),
                  })}
                {config.leftLogoUrl && config.rightLogoUrl && (
                  <span className="h-7 w-px bg-current/30" />
                )}
                {config.rightLogoUrl &&
                  renderInteractiveWrapper({
                    blockId: 'block:right-logo',
                    label: 'ডান লোগো',
                    resizable: false,
                    toolbarPlacement: 'bottom',
                    className: 'rounded',
                    children: () => (
                      <img
                        src={config.rightLogoUrl}
                        alt="Brand 2"
                        draggable={false}
                        style={{ height: `${Math.min(58, Math.round(logoH * 1.15))}px` }}
                        className="w-auto object-contain pointer-events-none"
                      />
                    ),
                  })}
              </div>
            )}

            {config.headerRibbonText &&
              renderInteractiveWrapper({
                blockId: 'block:ribbon-text',
                label: 'কভার ব্যানার',
                editable: Boolean(onUpdateConfigInline),
                resizable: true,
                defaultWPct: 55,
                style: {
                  backgroundColor: templatePreset.headerRibbonBg,
                  borderColor: `${slideAccent}70`,
                },
                className: `inline-flex items-center justify-center rounded-xl border font-bold text-white shadow-lg max-w-full ${
                  isMobileSim ? 'px-4 py-1.5 text-base' : 'px-8 py-2 text-[22px]'
                }`,
                children: (isEditing, finishEdit) =>
                  isEditing ? (
                    <input
                      autoFocus
                      data-export-skip="true"
                      value={config.headerRibbonText ?? ''}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateConfigInline?.({ headerRibbonText: e.target.value })
                      }
                      onBlur={finishEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape' || e.key === 'Enter') {
                          e.stopPropagation();
                          finishEdit();
                        }
                      }}
                      className="w-full min-w-[220px] bg-black/50 rounded px-2 py-0.5 text-center text-white outline-none ring-1 ring-[#00D2FF]"
                    />
                  ) : (
                    <span className="truncate">{config.headerRibbonText}</span>
                  ),
              })}

            {renderInteractiveWrapper({
              blockId: 'block:title',
              label: 'মূল শিরোনাম',
              editable: Boolean(onUpdateSlideInline),
              resizable: true,
              defaultWPct: 90,
              style: { color: slideAccent },
              className: `font-extrabold leading-[1.24] text-balance max-w-full rounded-lg px-2 ${
                isMobileSim
                  ? 'text-2xl'
                  : slide.title.length > 48
                    ? 'text-[36px]'
                    : 'text-[44px]'
              }`,
              children: (isEditing, finishEdit) =>
                isEditing ? (
                  <textarea
                    autoFocus
                    rows={2}
                    data-export-skip="true"
                    value={slide.title}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onUpdateSlideInline?.({ title: e.target.value })}
                    onBlur={finishEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        finishEdit();
                      }
                    }}
                    className="w-full bg-black/55 rounded px-2 py-1 text-center text-inherit outline-none ring-1 ring-[#00D2FF] resize-none"
                  />
                ) : (
                  <h2>{slide.title}</h2>
                ),
            })}

            {slide.subtitle &&
              renderInteractiveWrapper({
                blockId: 'block:subtitle',
                label: 'উপ-শিরোনাম',
                editable: Boolean(onUpdateSlideInline),
                resizable: true,
                defaultWPct: 80,
                style: { color: secondaryAccent },
                className: `font-bold leading-snug max-w-[880px] rounded-lg px-2 ${
                  isMobileSim ? 'text-base' : 'text-[24px]'
                }`,
                children: (isEditing, finishEdit) =>
                  isEditing ? (
                    <textarea
                      autoFocus
                      rows={2}
                      data-export-skip="true"
                      value={slide.subtitle ?? ''}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateSlideInline?.({ subtitle: e.target.value })}
                      onBlur={finishEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          finishEdit();
                        }
                      }}
                      className="w-full bg-black/55 rounded px-2 py-1 text-center text-inherit outline-none ring-1 ring-[#00D2FF] resize-none"
                    />
                  ) : (
                    <p>{slide.subtitle}</p>
                  ),
              })}

            {slide.prompt &&
              renderInteractiveWrapper({
                blockId: 'block:cover-prompt',
                label: 'উপস্থাপক / বিবরণ',
                editable: Boolean(onUpdateSlideInline),
                resizable: true,
                defaultWPct: 70,
                className: `${
                  isMobileSim ? 'text-sm' : 'text-[18px]'
                } opacity-85 font-semibold rounded-lg px-2`,
                children: (isEditing, finishEdit) =>
                  isEditing ? (
                    <textarea
                      autoFocus
                      rows={2}
                      data-export-skip="true"
                      value={slide.prompt ?? ''}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateSlideInline?.({ prompt: e.target.value })}
                      onBlur={finishEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          finishEdit();
                        }
                      }}
                      className="w-full bg-black/55 rounded px-2 py-1 text-center text-inherit outline-none ring-1 ring-[#00D2FF] resize-none"
                    />
                  ) : (
                    <p>{slide.prompt}</p>
                  ),
              })}

            {config.watermarkLogoUrl &&
              renderInteractiveWrapper({
                blockId: 'block:watermark-logo',
                label: 'কভার ব্যাজ',
                resizable: false,
                className: 'rounded-lg',
                children: () => (
                  <img
                    src={config.watermarkLogoUrl}
                    alt="Channel Badge"
                    draggable={false}
                    className="h-14 w-auto rounded-lg bg-white/95 p-1.5 object-contain shadow-lg shrink-0 pointer-events-none"
                  />
                ),
              })}
          </div>
        ) : isDivider || isSummary ? (
          <div
            onPointerDown={(e) => {
              if (interactive && e.target === e.currentTarget) {
                onSelectElement?.(null);
                setEditingBlockId(null);
              }
            }}
            className="my-auto flex flex-col items-center justify-center text-center gap-4 max-w-[920px] mx-auto w-full"
          >
            <div className="h-1.5 w-24 rounded-full" style={{ backgroundColor: slideAccent }} />

            {renderInteractiveWrapper({
              blockId: 'block:title',
              label: 'শিরোনাম',
              editable: Boolean(onUpdateSlideInline),
              resizable: true,
              defaultWPct: 88,
              className: `font-extrabold leading-snug text-balance rounded-lg px-2 ${
                isMobileSim ? 'text-2xl' : 'text-[42px]'
              }`,
              children: (isEditing, finishEdit) =>
                isEditing ? (
                  <textarea
                    autoFocus
                    rows={2}
                    data-export-skip="true"
                    value={slide.title}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => onUpdateSlideInline?.({ title: e.target.value })}
                    onBlur={finishEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        finishEdit();
                      }
                    }}
                    className="w-full bg-black/55 rounded px-2 py-1 text-center text-inherit outline-none ring-1 ring-[#00D2FF] resize-none"
                  />
                ) : (
                  <h2>{slide.title}</h2>
                ),
            })}

            {slide.subtitle &&
              renderInteractiveWrapper({
                blockId: 'block:subtitle',
                label: 'উপ-শিরোনাম',
                editable: Boolean(onUpdateSlideInline),
                resizable: true,
                defaultWPct: 80,
                style: { color: slideAccent },
                className: `${
                  isMobileSim ? 'text-base' : 'text-[22px]'
                } font-semibold opacity-90 rounded-lg px-2`,
                children: (isEditing, finishEdit) =>
                  isEditing ? (
                    <textarea
                      autoFocus
                      rows={2}
                      data-export-skip="true"
                      value={slide.subtitle ?? ''}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateSlideInline?.({ subtitle: e.target.value })}
                      onBlur={finishEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          finishEdit();
                        }
                      }}
                      className="w-full bg-black/55 rounded px-2 py-1 text-center text-inherit outline-none ring-1 ring-[#00D2FF] resize-none"
                    />
                  ) : (
                    <p>{slide.subtitle}</p>
                  ),
              })}

            {slide.prompt &&
              renderInteractiveWrapper({
                blockId: 'block:cover-prompt',
                label: 'বিবরণ টেক্সট',
                editable: Boolean(onUpdateSlideInline),
                resizable: true,
                defaultWPct: 75,
                className: `${isMobileSim ? 'text-sm' : 'text-[18px]'} opacity-80 rounded-lg px-2`,
                children: (isEditing, finishEdit) =>
                  isEditing ? (
                    <textarea
                      autoFocus
                      rows={2}
                      data-export-skip="true"
                      value={slide.prompt ?? ''}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateSlideInline?.({ prompt: e.target.value })}
                      onBlur={finishEdit}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.stopPropagation();
                          finishEdit();
                        }
                      }}
                      className="w-full bg-black/55 rounded px-2 py-1 text-center text-inherit outline-none ring-1 ring-[#00D2FF] resize-none"
                    />
                  ) : (
                    <p>{slide.prompt}</p>
                  ),
              })}
          </div>
        ) : (
          /* Question / Answer / Colorful Note Card Slide */
          <div
            onPointerDown={(e) => {
              if (interactive && e.target === e.currentTarget) {
                onSelectElement?.(null);
                setEditingBlockId(null);
              }
            }}
            className={`w-full mx-auto flex flex-col gap-4 ${
              !useSmart || app.layoutMode === 'classic'
                ? 'flex-1 min-h-0 justify-start'
                : 'justify-start'
            } ${hasCustomBoxBg ? 'rounded-2xl border p-6' : ''}`}
            style={
              useSmart
                ? {
                    maxWidth: isAdaptiveNarrow
                      ? '100%'
                      : `${Math.min(1190, Math.round(app.boxWidthPx * 1.28))}px`,
                    marginTop: `${app.boxMarginTopPx}px`,
                    minHeight: app.boxMinHeightPx > 0 ? `${app.boxMinHeightPx}px` : undefined,
                    ...(hasCustomBoxBg
                      ? {
                          backgroundColor: app.boxBgColor,
                          color: customBoxIsLight ? '#0F172A' : '#F8FAFC',
                          borderColor: customBoxIsLight
                            ? 'rgba(15, 23, 42, 0.14)'
                            : 'rgba(255, 255, 255, 0.16)',
                        }
                      : {}),
                  }
                : undefined
            }
          >
            {/* Question / Heading Frame Box */}
            {(slide.prompt || (slide.kind === 'custom' && slide.title)) &&
              renderInteractiveWrapper({
                blockId: 'block:question-box',
                label: slide.kind === 'custom' ? 'শিরোনাম বক্স' : 'প্রশ্ন বক্স',
                editable: Boolean(onUpdateSlideInline),
                resizable: true,
                defaultWPct: frameStyle?.qW ?? (useSmart ? app.questionWidthPct : 100),
                extraTranslatePct: { x: frameStyle?.qX || 0, y: frameStyle?.qY || 0 },
                style: {
                  width: frameStyle?.qW
                    ? `${frameStyle.qW}%`
                    : useSmart
                      ? `${app.questionWidthPct}%`
                      : '100%',
                  minHeight:
                    useSmart && app.questionMinHeightPx > 0
                      ? `${app.questionMinHeightPx}px`
                      : undefined,
                  borderColor: showFrame
                    ? `${slideAccent}D9`
                    : hasCustomQuestionBg
                      ? customQuestionBgIsLight
                        ? 'rgba(15,23,42,0.16)'
                        : 'rgba(255,255,255,0.2)'
                      : 'transparent',
                  backgroundColor: hasCustomQuestionBg
                    ? app.questionBgColor
                    : showFrame
                      ? `${templatePreset.surfaceColor}A6`
                      : 'transparent',
                  ...(resolvedQuestionTextColor ? { color: resolvedQuestionTextColor } : {}),
                },
                className:
                  showFrame || hasCustomQuestionBg
                    ? `rounded-2xl border-2 ${isMobileSim ? 'px-4 py-3' : 'px-6 py-4'} shadow-[0_0_24px_rgba(56,189,248,0.08)]`
                    : 'rounded-xl p-1',
                children: (isEditing, finishEdit) => (
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        style={{ color: slideAccent, fontSize: `${qFontPx}px` }}
                        className="shrink-0 font-bold leading-snug"
                      >
                        {slide.kind === 'custom' ? '✦' : '❖'}
                      </span>
                      <div
                        className="min-w-0 flex-1 space-y-1.5"
                        onBlur={(e) => {
                          if (!isEditing) return;
                          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                            finishEdit();
                          }
                        }}
                      >
                        {isEditing ? (
                          <div className="space-y-2" data-export-skip="true">
                            {slide.kind === 'custom' && (
                              <input
                                autoFocus={!slide.prompt}
                                value={slide.title}
                                placeholder="শিরোনাম লিখুন..."
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => onUpdateSlideInline?.({ title: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    finishEdit();
                                  }
                                }}
                                style={{ color: slideAccent, fontSize: `${qFontPx}px` }}
                                className="w-full bg-black/55 rounded px-2 py-1 font-extrabold outline-none ring-1 ring-[#00D2FF]"
                              />
                            )}
                            <textarea
                              autoFocus={slide.kind !== 'custom' || Boolean(slide.prompt)}
                              rows={3}
                              value={slide.prompt ?? ''}
                              placeholder="প্রশ্ন বা মূল টেক্সট লিখুন..."
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => onUpdateSlideInline?.({ prompt: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  e.stopPropagation();
                                  finishEdit();
                                }
                              }}
                              style={{ fontSize: `${qFontPx}px` }}
                              className="w-full bg-black/55 rounded px-2 py-1 font-bold leading-snug text-inherit outline-none ring-1 ring-[#00D2FF] resize-y"
                            />
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  finishEdit();
                                }}
                                className="rounded bg-[#00D2FF] px-2.5 py-0.5 text-xs font-bold text-[#04121F] cursor-pointer"
                              >
                                ✓ সম্পন্ন
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            {slide.kind === 'custom' && slide.title && (
                              <div
                                style={{
                                  color: slideAccent,
                                  fontSize: `${qFontPx + 2}px`,
                                }}
                                className="font-extrabold leading-snug"
                              >
                                {slide.title}
                              </div>
                            )}
                            {slide.prompt && (
                              <div
                                style={{ fontSize: `${qFontPx}px` }}
                                className="font-bold leading-snug whitespace-pre-line break-words"
                                dangerouslySetInnerHTML={{ __html: renderMathInlineHtml(slide.prompt) }}
                              />
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Right-Aligned Board Reference Tag */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {showCorrect && (
                        <span
                          style={{
                            borderColor: '#34D399',
                            backgroundColor: 'rgba(16, 185, 129, 0.2)',
                            color: isLightSlide ? '#065F46' : '#6EE7B7',
                          }}
                          className="inline-flex items-center gap-1 text-sm font-bold px-2.5 py-0.5 rounded border"
                        >
                          <Check className="h-3.5 w-3.5" />
                          উত্তর
                        </span>
                      )}
                      {slide.boardRef &&
                        renderInteractiveWrapper({
                          blockId: 'block:board-ref',
                          label: 'বোর্ড ট্যাগ',
                          editable: Boolean(onUpdateSlideInline),
                          resizable: false,
                          style: { color: secondaryAccent },
                          className: `font-bold tabular-nums whitespace-nowrap rounded px-1 ${
                            isMobileSim ? 'text-xs' : 'text-[19px]'
                          }`,
                          children: (isTagEditing, finishTagEdit) =>
                            isTagEditing ? (
                              <input
                                autoFocus
                                data-export-skip="true"
                                value={slide.boardRef ?? ''}
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateSlideInline?.({ boardRef: e.target.value })
                                }
                                onBlur={finishTagEdit}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape' || e.key === 'Enter') {
                                    e.stopPropagation();
                                    finishTagEdit();
                                  }
                                }}
                                className="w-[160px] bg-black/60 rounded px-2 py-0.5 text-right text-inherit outline-none ring-1 ring-[#00D2FF]"
                              />
                            ) : (
                              <span>{slide.boardRef}</span>
                            ),
                        })}
                    </div>
                  </div>
                ),
              })}

            {/* Colorful Concept Cards */}
            {slide.contentCards && slide.contentCards.length > 0 && (
              <div
                className={`grid gap-3.5 ${
                  slide.contentCards.length <= 2 || isMobileSim ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {slide.contentCards.map((card, cIdx) => {
                  const cardColor =
                    card.accent || SLIDE_COLORFUL_PALETTE[cIdx % SLIDE_COLORFUL_PALETTE.length];
                  return (
                    <React.Fragment key={card.id}>
                      {renderInteractiveWrapper({
                        blockId: `block:card:${card.id}`,
                        label: `কার্ড ${toBanglaDigits(cIdx + 1)}`,
                        editable: Boolean(onUpdateSlideInline),
                        resizable: true,
                        defaultWPct: 100,
                        style: {
                          borderColor: `${cardColor}66`,
                          borderLeftColor: cardColor,
                          backgroundColor: isLightSlide
                            ? `${cardColor}14`
                            : `${templatePreset.surfaceColor}CC`,
                        },
                        className: `rounded-xl border border-l-4 ${
                          isMobileSim ? 'px-3.5 py-2.5' : 'px-5 py-3.5'
                        } space-y-1`,
                        children: (isCardEditing, finishCardEdit) =>
                          isCardEditing ? (
                            <div
                              className="space-y-1.5"
                              data-export-skip="true"
                              onBlur={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                  finishCardEdit();
                                }
                              }}
                            >
                              <input
                                value={card.title ?? ''}
                                placeholder="কার্ড শিরোনাম..."
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  const nextCards = (slide.contentCards ?? []).map((c) =>
                                    c.id === card.id ? { ...c, title: e.target.value } : c
                                  );
                                  onUpdateSlideInline?.({ contentCards: nextCards });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    finishCardEdit();
                                  }
                                }}
                                style={{ color: cardColor }}
                                className="w-full bg-black/55 rounded px-2 py-0.5 text-[16px] font-extrabold outline-none ring-1 ring-[#00D2FF]"
                              />
                              <textarea
                                autoFocus
                                rows={2}
                                value={card.body}
                                placeholder="কার্ডের মূল তথ্য..."
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  const nextCards = (slide.contentCards ?? []).map((c) =>
                                    c.id === card.id ? { ...c, body: e.target.value } : c
                                  );
                                  onUpdateSlideInline?.({ contentCards: nextCards });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    e.stopPropagation();
                                    finishCardEdit();
                                  }
                                }}
                                style={{ fontSize: `${optFontPx}px` }}
                                className="w-full bg-black/55 rounded px-2 py-1 font-medium text-inherit outline-none ring-1 ring-[#00D2FF] resize-y"
                              />
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    finishCardEdit();
                                  }}
                                  className="rounded bg-[#00D2FF] px-2 py-0.5 text-[11px] font-bold text-[#04121F] cursor-pointer"
                                >
                                  ✓ সম্পন্ন
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {card.title && (
                                <div
                                  style={{ color: cardColor }}
                                  className={`font-extrabold ${
                                    isMobileSim ? 'text-xs' : 'text-[16px]'
                                  }`}
                                >
                                  {card.title}
                                </div>
                              )}
                              <div
                                style={{ fontSize: `${optFontPx}px` }}
                                className="font-medium leading-relaxed whitespace-pre-line break-words"
                                dangerouslySetInnerHTML={{
                                  __html: renderMathInlineHtml(card.body),
                                }}
                              />
                            </>
                          ),
                      })}
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Options Grid (Both Whole Group AND Every Individual Option Are Interactive!) */}
            {slide.options &&
              slide.options.length > 0 &&
              renderInteractiveWrapper({
                blockId: 'block:options-group',
                label: 'অপশন গ্রুপ',
                editable: false,
                resizable: true,
                defaultWPct:
                  frameStyle?.optW ??
                  (optAlignMode === 'right' || optAlignMode === 'left'
                    ? 48
                    : useSmart
                      ? app.optionWidthPct
                      : 100),
                extraTranslatePct: { x: frameStyle?.optX || 0, y: frameStyle?.optY || 0 },
                style: {
                  width: frameStyle?.optW
                    ? `${frameStyle.optW}%`
                    : optAlignMode === 'right' || optAlignMode === 'left'
                      ? '48%'
                      : useSmart
                        ? `${app.optionWidthPct}%`
                        : '100%',
                  marginLeft: optAlignMode === 'right' ? 'auto' : undefined,
                  marginRight: optAlignMode === 'left' ? 'auto' : undefined,
                },
                className: `grid gap-3 mt-1 rounded-xl ${
                  effectiveColumns === 1 ? 'grid-cols-1' : 'grid-cols-2'
                }`,
                children: () => (
                  <>
                    {slide.options!.map((opt, idx) => {
                      const highlight = showCorrect && opt.isCorrect;
                      const cleanRowStyle = optAlignMode === 'right' && !hasCustomOptBg;
                      const optStyle: React.CSSProperties = {
                        borderColor: highlight
                          ? '#34D399'
                          : cleanRowStyle
                            ? 'transparent'
                            : hasCustomOptBg
                              ? customOptIsLight
                                ? 'rgba(15, 23, 42, 0.16)'
                                : 'rgba(255, 255, 255, 0.2)'
                              : `${slideAccent}45`,
                        backgroundColor: highlight
                          ? 'rgba(16, 185, 129, 0.22)'
                          : cleanRowStyle
                            ? 'transparent'
                            : hasCustomOptBg
                              ? app.optionBgColor
                              : `${slideAccent}12`,
                        color:
                          !highlight && hasCustomOptBg
                            ? customOptIsLight
                              ? '#0F172A'
                              : '#F8FAFC'
                            : undefined,
                        minHeight: useSmart && !cleanRowStyle ? `${app.optionHeightPx}px` : undefined,
                        fontSize: `${optFontPx}px`,
                      };

                      return (
                        <React.Fragment key={`${opt.label}-${idx}`}>
                          {renderInteractiveWrapper({
                            blockId: `block:option:${idx}`,
                            label: `অপশন ${opt.label})`,
                            editable: Boolean(onUpdateSlideInline),
                            resizable: true,
                            defaultWPct: 100,
                            extraToolbar: onUpdateSlideInline ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextOpts = slide.options!.map((o, i) => ({
                                    ...o,
                                    isCorrect: i === idx,
                                  }));
                                  onUpdateSlideInline({ options: nextOpts });
                                }}
                                title="সঠিক উত্তর সেট করুন"
                                className={`inline-flex items-center gap-0.5 px-1 py-0.5 text-[10px] font-bold cursor-pointer ${
                                  opt.isCorrect
                                    ? 'text-emerald-400'
                                    : 'text-slate-300 hover:text-emerald-300'
                                }`}
                              >
                                <Check className="h-3 w-3" />
                                <span>সঠিক</span>
                              </button>
                            ) : undefined,
                            style: optStyle,
                            className: `rounded-xl ${
                              cleanRowStyle ? 'border-0 px-2 py-1.5' : 'border px-4 py-2.5'
                            } flex items-center gap-3 transition-colors`,
                            children: (isOptEditing, finishOptEdit) => (
                              <>
                                <span
                                  style={{
                                    backgroundColor: highlight
                                      ? '#10B981'
                                      : cleanRowStyle
                                        ? 'transparent'
                                        : slideAccent,
                                    color: highlight
                                      ? '#FFFFFF'
                                      : cleanRowStyle
                                        ? secondaryAccent
                                        : '#090B0E',
                                  }}
                                  className={`shrink-0 font-bold rounded-md flex items-center justify-center ${
                                    cleanRowStyle ? 'min-w-[1.5em]' : 'h-8 w-8 text-[15px]'
                                  }`}
                                >
                                  {cleanRowStyle ? `${opt.label})` : opt.label}
                                </span>
                                {isOptEditing ? (
                                  <input
                                    autoFocus
                                    data-export-skip="true"
                                    value={opt.text}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => {
                                      const nextOpts = slide.options!.map((o, i) =>
                                        i === idx ? { ...o, text: e.target.value } : o
                                      );
                                      onUpdateSlideInline?.({ options: nextOpts });
                                    }}
                                    onBlur={finishOptEdit}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape' || e.key === 'Enter') {
                                        e.stopPropagation();
                                        finishOptEdit();
                                      }
                                    }}
                                    className="flex-1 min-w-0 bg-black/55 rounded px-2 py-0.5 font-medium text-inherit outline-none ring-1 ring-[#00D2FF]"
                                  />
                                ) : (
                                  <span
                                    className="font-medium leading-snug flex-1 min-w-0 break-words"
                                    dangerouslySetInnerHTML={{
                                      __html: renderMathInlineHtml(opt.text),
                                    }}
                                  />
                                )}
                                {highlight && <Check className="h-5 w-5 shrink-0 text-[#34D399]" />}
                              </>
                            ),
                          })}
                        </React.Fragment>
                      );
                    })}
                  </>
                ),
              })}

            {/* Explanation Box */}
            {showExpBlock &&
              slide.explanation &&
              renderInteractiveWrapper({
                blockId: 'block:explanation-box',
                label: 'ব্যাখ্যা বক্স',
                editable: Boolean(onUpdateSlideInline),
                resizable: true,
                defaultWPct: 100,
                style: {
                  borderColor: `${slideAccent}55`,
                  backgroundColor: `${slideAccent}14`,
                },
                className: 'rounded-xl border px-4 py-3 text-[16px] leading-relaxed',
                children: (isExpEditing, finishExpEdit) => (
                  <>
                    <span className="font-bold" style={{ color: slideAccent }}>
                      ব্যাখ্যা:{' '}
                    </span>
                    {isExpEditing ? (
                      <textarea
                        autoFocus
                        rows={2}
                        data-export-skip="true"
                        value={slide.explanation ?? ''}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateSlideInline?.({ explanation: e.target.value })}
                        onBlur={finishExpEdit}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.stopPropagation();
                            finishExpEdit();
                          }
                        }}
                        className="w-full mt-1 bg-black/55 rounded px-2 py-1 text-inherit outline-none ring-1 ring-[#00D2FF] resize-y"
                      />
                    ) : (
                      <span
                        className="opacity-95 whitespace-pre-line"
                        dangerouslySetInnerHTML={{
                          __html: renderMathInlineHtml(slide.explanation || ''),
                        }}
                      />
                    )}
                  </>
                ),
              })}
          </div>
        )}
      </div>

      {/* Bottom Studio Footer (3-column grid prevents title / watermark / counter collision) */}
      {showFooter && (
        <div
          style={{
            borderColor: isLightSlide ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)',
          }}
          className={`relative z-10 shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-4 border-t bg-black/25 ${
            isMobileSim ? 'h-[34px] px-3.5 text-[11px]' : 'h-[40px] px-8 text-[13px]'
          }`}
        >
          {renderInteractiveWrapper({
            blockId: 'block:footer-title',
            label: 'ফুটার শিরোনাম',
            editable: Boolean(onUpdateConfigInline),
            resizable: false,
            className: 'min-w-0 rounded px-1',
            children: (isEditing, finishEdit) =>
              isEditing ? (
                <input
                  autoFocus
                  data-export-skip="true"
                  value={config.title}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onUpdateConfigInline?.({ title: e.target.value })}
                  onBlur={finishEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' || e.key === 'Enter') {
                      e.stopPropagation();
                      finishEdit();
                    }
                  }}
                  className="w-full bg-black/65 rounded px-1.5 py-0.5 text-white outline-none ring-1 ring-[#00D2FF]"
                />
              ) : (
                <span className="block truncate opacity-75">
                  {config.title || config.presenterName}
                </span>
              ),
          })}

          {renderInteractiveWrapper({
            blockId: 'block:footer-wm',
            label: 'চ্যানেল ওয়াটারমার্ক',
            editable: Boolean(onUpdateConfigInline),
            resizable: false,
            className: 'min-w-0 rounded px-1',
            children: (isEditing, finishEdit) =>
              isEditing ? (
                <input
                  autoFocus
                  data-export-skip="true"
                  value={config.footerWatermark ?? ''}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onUpdateConfigInline?.({ footerWatermark: e.target.value })}
                  onBlur={finishEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' || e.key === 'Enter') {
                      e.stopPropagation();
                      finishEdit();
                    }
                  }}
                  className="w-[240px] bg-black/65 rounded px-1.5 py-0.5 text-center text-white outline-none ring-1 ring-[#00D2FF]"
                />
              ) : (
                <span
                  className={`block font-extrabold tracking-wide opacity-95 truncate ${
                    isMobileSim ? 'max-w-[140px] text-xs' : 'max-w-[440px] text-[15px]'
                  }`}
                >
                  {config.footerWatermark || ''}
                </span>
              ),
          })}

          <span className="text-right font-mono tabular-nums opacity-75 whitespace-nowrap">
            {toBanglaDigits(slideNumber)} / {toBanglaDigits(totalSlides)}
          </span>
        </div>
      )}

      {/* Illustrator Freeform Elements Layer (transparent container lets clicks pass to built-in blocks) */}
      <IllustratorOverlay
        elements={slide.elements ?? []}
        editMode={interactive}
        selectedId={selectedElementId}
        referenceWidthPx={isAdaptiveNarrow ? undefined : canonicalDim.width}
        onSelectElement={(id) => {
          if (id) setEditingBlockId(null);
          onSelectElement?.(id);
        }}
        onUpdateElement={onUpdateElement}
        onDuplicateElement={onDuplicateElement}
        onDeleteElement={onDeleteElement}
      />
    </div>
  );
}
