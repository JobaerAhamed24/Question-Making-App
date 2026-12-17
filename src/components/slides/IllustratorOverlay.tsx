import React, { useEffect, useRef, useState } from 'react';
import { Copy, Pencil, Trash2 } from 'lucide-react';
import { renderMathInlineHtml } from '../../lib/richText';
import type { SlideCanvasElement } from '../../types/domain';

interface IllustratorOverlayProps {
  elements: SlideCanvasElement[];
  editMode: boolean;
  selectedId: string | null;
  referenceWidthPx?: number;
  compact?: boolean;
  onSelectElement?: (id: string | null) => void;
  onUpdateElement?: (id: string, patch: Partial<SlideCanvasElement>) => void;
  onDuplicateElement?: (id: string) => void;
  onDeleteElement?: (id: string) => void;
}

export function IllustratorOverlay({
  elements,
  editMode,
  selectedId,
  referenceWidthPx,
  compact = false,
  onSelectElement,
  onUpdateElement,
  onDuplicateElement,
  onDeleteElement,
}: IllustratorOverlayProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(referenceWidthPx || 780);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const onUpdateElementRef = useRef(onUpdateElement);
  onUpdateElementRef.current = onUpdateElement;

  const dragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    rectW: number;
    rectH: number;
  } | null>(null);

  useEffect(() => {
    if (referenceWidthPx) {
      setMeasuredWidth(referenceWidthPx);
      return;
    }
    const el = layerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    setMeasuredWidth(el.getBoundingClientRect().width || 780);
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setMeasuredWidth(entry.contentRect.width);
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [referenceWidthPx]);

  useEffect(() => {
    if (!editMode) {
      setEditingId(null);
      setSnapGuides({ x: false, y: false });
      dragRef.current = null;
    }
  }, [editMode]);

  useEffect(() => {
    const handleWindowMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || !onUpdateElementRef.current) return;
      const dxPx = e.clientX - drag.startClientX;
      const dyPx = e.clientY - drag.startClientY;
      const dxPct = (dxPx / drag.rectW) * 100;
      const dyPct = (dyPx / drag.rectH) * 100;

      if (drag.mode === 'move') {
        let nextX = Math.max(-10, Math.min(95, drag.origX + dxPct));
        let nextY = Math.max(-5, Math.min(95, drag.origY + dyPct));

        const centerX = nextX + drag.origW / 2;
        const snapX = Math.abs(centerX - 50) < 1.5;
        if (snapX) {
          nextX = 50 - drag.origW / 2;
        }
        const snapY = Math.abs(nextY - 50) < 1.5;
        if (snapY) {
          nextY = 50;
        }
        setSnapGuides({ x: snapX, y: snapY });
        onUpdateElementRef.current(drag.id, {
          xPct: Number(nextX.toFixed(2)),
          yPct: Number(nextY.toFixed(2)),
        });
      } else {
        const nextW = Math.max(4, Math.min(100, drag.origW + dxPct));
        const nextH = drag.origH > 0 ? Math.max(2, Math.min(100, drag.origH + dyPct)) : undefined;
        onUpdateElementRef.current(drag.id, {
          wPct: Number(nextW.toFixed(2)),
          ...(nextH !== undefined ? { hPct: Number(nextH.toFixed(2)) } : {}),
        });
      }
    };

    const handleWindowUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      setSnapGuides({ x: false, y: false });
    };

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', handleWindowUp);
    window.addEventListener('pointercancel', handleWindowUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowUp);
      window.removeEventListener('pointercancel', handleWindowUp);
    };
  }, []);

  const widthScale = Math.max(0.18, measuredWidth / 1280);

  if (elements.length === 0 && !editMode) return null;

  return (
    <div
      ref={layerRef}
      className="pointer-events-none absolute inset-0 z-[22] overflow-hidden"
    >
      {/* Illustrator Center Snap Alignment Guides */}
      {editMode && snapGuides.x && (
        <div
          data-export-skip="true"
          className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-[1.5px] bg-[#00D2FF]/80"
        />
      )}
      {editMode && snapGuides.y && (
        <div
          data-export-skip="true"
          className="pointer-events-none absolute left-0 right-0 top-1/2 h-[1.5px] bg-[#00D2FF]/80"
        />
      )}

      {elements.map((el) => {
        const isSelected = editMode && selectedId === el.id;
        const isEditing = editMode && editingId === el.id;
        const scaledFont = Math.max(6, Math.round((el.fontSize || 24) * widthScale));
        const scaledBorderW =
          el.borderWidth !== undefined ? Math.max(1, el.borderWidth * widthScale) : undefined;

        const baseStyle: React.CSSProperties = {
          left: `${el.xPct}%`,
          top: `${el.yPct}%`,
          width: `${el.wPct}%`,
          height: el.hPct !== undefined ? `${el.hPct}%` : undefined,
          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
          opacity: el.opacity ?? 1,
          color: el.color || '#F8FAFC',
          backgroundColor: el.bgColor || 'transparent',
          borderColor: el.borderColor || 'transparent',
          borderWidth: scaledBorderW ? `${scaledBorderW}px` : undefined,
          borderStyle: scaledBorderW && scaledBorderW > 0 ? 'solid' : undefined,
          borderRadius:
            el.shapeKind === 'circle'
              ? '9999px'
              : el.shapeKind === 'pill'
                ? '9999px'
                : el.borderRadius !== undefined
                  ? `${Math.round(el.borderRadius * widthScale)}px`
                  : undefined,
          fontSize: `${scaledFont}px`,
          fontWeight:
            el.fontWeight === 'extrabold'
              ? 800
              : el.fontWeight === 'bold'
                ? 700
                : el.fontWeight === 'semibold'
                  ? 600
                  : 400,
          textAlign: el.align || 'left',
        };

        return (
          <div
            key={el.id}
            style={baseStyle}
            onPointerDown={(e) => {
              if (!editMode) return;
              e.stopPropagation();
              onSelectElement?.(el.id);
              if (isEditing) return;
              const rect = layerRef.current?.getBoundingClientRect();
              if (!rect || rect.width <= 0 || rect.height <= 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                id: el.id,
                mode: 'move',
                startClientX: e.clientX,
                startClientY: e.clientY,
                origX: el.xPct,
                origY: el.yPct,
                origW: el.wPct,
                origH: el.hPct ?? 0,
                rectW: rect.width,
                rectH: rect.height,
              };
            }}
            onDoubleClick={(e) => {
              if (!editMode || (el.type !== 'text' && el.type !== 'badge')) return;
              e.stopPropagation();
              onSelectElement?.(el.id);
              setEditingId(el.id);
            }}
            className={`absolute select-none transition-shadow ${
              editMode ? 'cursor-move pointer-events-auto' : ''
            } ${
              isSelected
                ? 'ring-2 ring-[#00D2FF] shadow-[0_0_0_1px_rgba(0,0,0,0.4)]'
                : editMode
                  ? 'hover:ring-1 hover:ring-[#00D2FF]/60'
                  : ''
            }`}
          >
            {el.type === 'image' && el.imageUrl ? (
              <img
                src={el.imageUrl}
                alt="স্লাইড লোগো বা ছবি"
                draggable={false}
                className="w-full h-full object-contain pointer-events-none"
              />
            ) : el.type === 'shape' ? (
              el.shapeKind === 'divider' ? (
                <div
                  className="w-full"
                  style={{
                    height: `${Math.max(2, Math.round(3 * widthScale))}px`,
                    backgroundColor: el.bgColor || el.borderColor || '#38BDF8',
                  }}
                />
              ) : (
                <div className="w-full h-full" />
              )
            ) : isEditing ? (
              <textarea
                autoFocus
                rows={2}
                data-export-skip="true"
                value={el.text ?? ''}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onUpdateElement?.(el.id, { text: e.target.value })}
                onBlur={() => setEditingId(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setEditingId(null);
                  }
                }}
                style={{
                  color: el.color || '#F8FAFC',
                  textAlign: el.align || 'left',
                  fontSize: 'inherit',
                  fontWeight: 'inherit',
                }}
                className="w-full bg-black/55 rounded px-1.5 py-0.5 outline-none ring-1 ring-[#00D2FF] resize-none"
              />
            ) : (
              <div
                className={`${
                  el.type === 'badge' ? 'px-2.5 py-1' : 'px-1 py-0.5'
                } leading-snug whitespace-pre-line break-words ${compact ? 'truncate' : ''}`}
                dangerouslySetInnerHTML={{
                  __html: renderMathInlineHtml(el.text || ''),
                }}
              />
            )}

            {/* Illustrator Selection Handles & Floating Action Bar */}
            {isSelected && !isEditing && (
              <>
                {/* Floating action controls */}
                <div
                  data-export-skip="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`absolute ${
                    el.yPct < 8 ? 'top-full mt-1.5' : '-top-8'
                  } right-0 z-30 flex items-center gap-1 rounded-md bg-[#0B1220] border border-[#00D2FF]/70 px-1.5 py-0.5 shadow-xl`}
                >
                  {(el.type === 'text' || el.type === 'badge') && (
                    <button
                      type="button"
                      onClick={() => setEditingId(el.id)}
                      title="টেক্সট এডিট"
                      className="inline-flex items-center gap-0.5 px-1 py-0.5 text-[11px] font-semibold text-sky-300 hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDuplicateElement?.(el.id)}
                    title="ডুপ্লিকেট / কপি"
                    className="p-0.5 text-slate-200 hover:text-[#00D2FF] cursor-pointer"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteElement?.(el.id)}
                    title="মুছুন"
                    className="p-0.5 text-slate-200 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                {/* Corner Resize Handle */}
                <div
                  data-export-skip="true"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const rect = layerRef.current?.getBoundingClientRect();
                    if (!rect || rect.width <= 0 || rect.height <= 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragRef.current = {
                      id: el.id,
                      mode: 'resize',
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      origX: el.xPct,
                      origY: el.yPct,
                      origW: el.wPct,
                      origH: el.hPct ?? 0,
                      rectW: rect.width,
                      rectH: rect.height,
                    };
                  }}
                  title="আকার পরিবর্তন (Resize)"
                  className="absolute -bottom-1.5 -right-1.5 z-30 h-3.5 w-3.5 rounded-sm border border-white bg-[#00D2FF] cursor-nwse-resize shadow"
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
