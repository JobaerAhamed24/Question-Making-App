import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Circle,
  Eraser,
  Eye,
  EyeOff,
  GripHorizontal,
  Highlighter,
  Minus,
  MousePointer2,
  PenTool,
  Presentation,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { toBanglaDigits } from '../../lib/bn';
import {
  EPIC_EXTRA_COLORS,
  EPIC_PEN_SIZES,
  EPIC_PRIMARY_COLORS,
  type EpicPenTool,
} from './smartboardPenTypes';

interface SmartboardEpicPenDockProps {
  activeTool: EpicPenTool;
  onSelectTool: (tool: EpicPenTool) => void;
  inkVisible: boolean;
  onToggleInkVisible: () => void;
  penColor: string;
  onSelectColor: (color: string) => void;
  penSize: number;
  onSelectSize: (size: number) => void;
  canUndo: boolean;
  onUndo: () => void;
  canClear: boolean;
  onClear: () => void;
  blankBoard: boolean;
  onToggleBlankBoard: () => void;
  onCaptureSnapshot: () => void;
  settingsOpen: boolean;
  isLightTheme: boolean;
  onCloseDock: () => void;
  contained?: boolean;
}

export function SmartboardEpicPenDock({
  activeTool,
  onSelectTool,
  inkVisible,
  onToggleInkVisible,
  penColor,
  onSelectColor,
  penSize,
  onSelectSize,
  canUndo,
  onUndo,
  canClear,
  onClear,
  blankBoard,
  onToggleBlankBoard,
  onCaptureSnapshot,
  settingsOpen,
  isLightTheme,
  onCloseDock,
  contained = false,
}: SmartboardEpicPenDockProps) {
  const [flyout, setFlyout] = useState<'pen' | 'shape' | 'size' | 'color' | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const closeOnOutside = (e: PointerEvent) => {
      if (flyout && dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setFlyout(null);
      }
    };
    window.addEventListener('pointerdown', closeOnOutside);
    return () => window.removeEventListener('pointerdown', closeOnOutside);
  }, [flyout]);

  const isPenGroup = activeTool === 'pen' || activeTool === 'highlighter';
  const isShapeGroup =
    activeTool === 'line' ||
    activeTool === 'arrow' ||
    activeTool === 'rect' ||
    activeTool === 'circle';

  const dockBg = isLightTheme
    ? 'bg-white/95 border-slate-300 text-slate-800 shadow-xl'
    : 'bg-[#0F172A]/95 border-white/20 text-slate-100 shadow-2xl';

  const flyoutBg = isLightTheme
    ? 'bg-white border-slate-300 text-slate-800 shadow-xl'
    : 'bg-[#0F172A] border-white/20 text-slate-100 shadow-2xl';

  const itemHover = isLightTheme ? 'hover:bg-slate-100' : 'hover:bg-white/10';
  const activeClass = 'bg-[#00A8D8] text-white';

  const renderShapeIcon = () => {
    if (activeTool === 'arrow') return <ArrowUpRight className="h-4 w-4" />;
    if (activeTool === 'rect') return <Square className="h-4 w-4" />;
    if (activeTool === 'circle') return <Circle className="h-4 w-4" />;
    return <Minus className="h-4 w-4 -rotate-45" />;
  };

  return (
    <div
      ref={dockRef}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className={`${
        contained
          ? 'absolute right-2 top-1/2 -translate-y-1/2 z-30'
          : `fixed top-1/2 -translate-y-1/2 z-40 transition-[right] duration-150 ${
              settingsOpen ? 'right-[20.75rem]' : 'right-2.5'
            }`
      } flex flex-col items-center rounded-xl border backdrop-blur-md p-1 gap-0.5 select-none ${dockBg}`}
    >
      {/* Top Drag Handle + Collapse */}
      <div
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: offset.x,
            origY: offset.y,
          };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setOffset({
            x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
            y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onDoubleClick={() => setOffset({ x: 0, y: 0 })}
        title="টেনে যেকোনো জায়গায় নিন (ডাবল ক্লিক: রিসেট)"
        className="w-full flex items-center justify-center py-0.5 opacity-60 hover:opacity-100 cursor-grab active:cursor-grabbing"
      >
        <GripHorizontal className="h-3.5 w-3.5" />
      </div>

      {/* 1. Eye: Show/Hide Ink */}
      <button
        type="button"
        onClick={onToggleInkVisible}
        title={inkVisible ? 'আঁকা লুকান (H)' : 'আঁকা দেখান (H)'}
        className={`relative h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
          inkVisible ? activeClass : itemHover
        }`}
      >
        {inkVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 opacity-70" />}
      </button>

      {/* 2. Cursor Mode */}
      <button
        type="button"
        onClick={() => {
          onSelectTool('cursor');
          setFlyout(null);
        }}
        title="মাউস কার্সর মোড (১) — ক্লিক ও স্ক্রল করার জন্য"
        className={`relative h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
          activeTool === 'cursor' ? activeClass : itemHover
        }`}
      >
        <MousePointer2 className="h-4 w-4" />
      </button>

      {/* 3. Pen / Highlighter (with corner triangle flyout) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            if (isPenGroup) {
              setFlyout((f) => (f === 'pen' ? null : 'pen'));
            } else {
              onSelectTool('pen');
              setFlyout(null);
            }
          }}
          title="পেন / হাইলাইটার (২ / ৩)"
          className={`relative h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
            isPenGroup ? activeClass : itemHover
          }`}
        >
          {activeTool === 'highlighter' ? (
            <Highlighter className="h-4 w-4" />
          ) : (
            <PenTool className="h-4 w-4" />
          )}
          <span className="absolute bottom-0.5 right-0.5 h-0 w-0 border-l-[5px] border-l-transparent border-b-[5px] border-b-current opacity-80" />
        </button>

        {flyout === 'pen' && (
          <div
            className={`absolute right-full top-0 mr-2 flex flex-col gap-1 rounded-xl border p-1.5 min-w-[132px] ${flyoutBg}`}
          >
            <button
              type="button"
              onClick={() => {
                onSelectTool('pen');
                setFlyout(null);
              }}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                activeTool === 'pen' ? activeClass : itemHover
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>পেন</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectTool('highlighter');
                setFlyout(null);
              }}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                activeTool === 'highlighter' ? activeClass : itemHover
              }`}
            >
              <Highlighter className="h-3.5 w-3.5" />
              <span>হাইলাইটার</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Line & Shapes (Line / Arrow / Rect / Circle) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            if (!isShapeGroup) {
              onSelectTool('line');
            }
            setFlyout((f) => (f === 'shape' ? null : 'shape'));
          }}
          title="লাইন, তীর ও জ্যামিতিক শেপ"
          className={`relative h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
            isShapeGroup ? activeClass : itemHover
          }`}
        >
          {renderShapeIcon()}
          <span className="absolute bottom-0.5 right-0.5 h-0 w-0 border-l-[5px] border-l-transparent border-b-[5px] border-b-current opacity-80" />
        </button>

        {flyout === 'shape' && (
          <div
            className={`absolute right-full top-0 mr-2 flex flex-col gap-1 rounded-xl border p-1.5 min-w-[138px] ${flyoutBg}`}
          >
            {(
              [
                { id: 'line', label: 'সোজা দাগ (Line)', Icon: Minus },
                { id: 'arrow', label: 'তীর চিহ্ন (Arrow)', Icon: ArrowUpRight },
                { id: 'rect', label: 'আয়তক্ষেত্র', Icon: Square },
                { id: 'circle', label: 'বৃত্ত / উপবৃত্ত', Icon: Circle },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectTool(id);
                  setFlyout(null);
                }}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  activeTool === id ? activeClass : itemHover
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 5. Text Label Tool */}
      <button
        type="button"
        onClick={() => {
          onSelectTool('text');
          setFlyout(null);
        }}
        title="বোর্ডে টেক্সট লিখুন (T)"
        className={`h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
          activeTool === 'text' ? activeClass : itemHover
        }`}
      >
        <Type className="h-4 w-4" />
      </button>

      {/* 6. Eraser */}
      <button
        type="button"
        onClick={() => {
          onSelectTool('eraser');
          setFlyout(null);
        }}
        title="ইরেজার (E)"
        className={`h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
          activeTool === 'eraser' ? activeClass : itemHover
        }`}
      >
        <Eraser className="h-4 w-4" />
      </button>

      {/* 7. Brush Size Dot */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setFlyout((f) => (f === 'size' ? null : 'size'))}
          title={`পেন সাইজ (${toBanglaDigits(penSize)} px)`}
          className={`h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${itemHover}`}
        >
          <span
            className="rounded-full bg-current transition-all"
            style={{
              width: `${Math.max(5, Math.min(18, penSize + 4))}px`,
              height: `${Math.max(5, Math.min(18, penSize + 4))}px`,
            }}
          />
        </button>

        {flyout === 'size' && (
          <div
            className={`absolute right-full top-0 mr-2 flex items-center gap-1.5 rounded-xl border p-2 ${flyoutBg}`}
          >
            {EPIC_PEN_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  onSelectSize(sz);
                  setFlyout(null);
                }}
                title={`${toBanglaDigits(sz)} px`}
                className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer ${
                  penSize === sz ? activeClass : itemHover
                }`}
              >
                <span
                  className="rounded-full bg-current"
                  style={{
                    width: `${Math.max(4, Math.min(18, sz + 4))}px`,
                    height: `${Math.max(4, Math.min(18, sz + 4))}px`,
                  }}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 8. Undo */}
      <button
        type="button"
        disabled={!canUndo}
        onClick={onUndo}
        title="আনডু (Ctrl+Z)"
        className={`h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer disabled:opacity-30 transition-colors ${itemHover}`}
      >
        <Undo2 className="h-4 w-4" />
      </button>

      {/* 9. Trash / Clear Slide Ink */}
      <button
        type="button"
        disabled={!canClear}
        onClick={onClear}
        title="সব আঁকা মুছুন"
        className={`h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer disabled:opacity-30 text-rose-400 transition-colors ${itemHover}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <div className="w-6 border-t border-current/15 my-0.5" />

      {/* 10. Blank Scratchboard Cover (Easel icon from Epic Pen) */}
      <button
        type="button"
        onClick={onToggleBlankBoard}
        title={blankBoard ? 'প্রশ্নের বোর্ডে ফিরুন' : 'খালি বোর্ড (বড় অঙ্ক সমাধানের জন্য)'}
        className={`h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
          blankBoard ? 'bg-amber-400 text-slate-950' : itemHover
        }`}
      >
        <Presentation className="h-4 w-4" />
      </button>

      {/* 11. Camera Snapshot (Download PNG) */}
      <button
        type="button"
        onClick={onCaptureSnapshot}
        title="স্লাইড ও সমাধানের ছবি (PNG) সেভ করুন"
        className={`h-8 w-9 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${itemHover}`}
      >
        <Camera className="h-4 w-4" />
      </button>

      {/* 12. Epic Pen Bottom Signature Color Grid + Custom Picker */}
      <div className="relative mt-0.5">
        <div className="grid grid-cols-2 gap-0.5 rounded-lg overflow-hidden border border-current/25 p-0.5">
          {EPIC_PRIMARY_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              onClick={() => {
                onSelectColor(c.value);
                if (activeTool === 'cursor' || activeTool === 'eraser') {
                  onSelectTool('pen');
                }
              }}
              style={{ backgroundColor: c.value }}
              className={`h-4 w-4 rounded-[3px] cursor-pointer transition-transform ${
                penColor === c.value ? 'ring-2 ring-white scale-105 z-10' : 'opacity-90 hover:opacity-100'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => setFlyout((f) => (f === 'color' ? null : 'color'))}
          title="আরও রং দেখুন"
          className="mt-0.5 w-full h-3.5 rounded flex items-center justify-center text-[9px] font-bold opacity-80 hover:opacity-100 cursor-pointer"
          style={{ backgroundColor: penColor }}
        >
          <span className="sr-only">আরও রং</span>
        </button>

        {flyout === 'color' && (
          <div
            className={`absolute right-full bottom-0 mr-2 flex flex-col gap-2 rounded-xl border p-2.5 min-w-[165px] ${flyoutBg}`}
          >
            <div className="grid grid-cols-5 gap-1.5">
              {[...EPIC_PRIMARY_COLORS, ...EPIC_EXTRA_COLORS].map((c) => (
                <button
                  key={c.value}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    onSelectColor(c.value);
                    if (activeTool === 'cursor' || activeTool === 'eraser') {
                      onSelectTool('pen');
                    }
                    setFlyout(null);
                  }}
                  style={{ backgroundColor: c.value }}
                  className={`h-6 w-6 rounded-full border cursor-pointer ${
                    penColor === c.value
                      ? 'ring-2 ring-[#00A859] border-white scale-110'
                      : 'border-current/30'
                  }`}
                />
              ))}
            </div>
            <label className="flex items-center justify-between text-[11px] gap-2">
              <span>কাস্টম রং</span>
              <input
                type="color"
                value={penColor}
                onChange={(e) => {
                  onSelectColor(e.target.value);
                  if (activeTool === 'cursor' || activeTool === 'eraser') {
                    onSelectTool('pen');
                  }
                }}
                className="h-6 w-9 rounded border border-current/25 bg-transparent cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={onCloseDock}
              className="text-[11px] text-rose-400 hover:underline text-left cursor-pointer"
            >
              পেন ডক লুকান
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
