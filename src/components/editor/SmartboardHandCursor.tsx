import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import type { EpicPenTool } from './smartboardPenTypes';

export interface HandCursorHandle {
  move: (clientX: number, clientY: number) => void;
  setPressed: (pressed: boolean) => void;
  hide: () => void;
}

interface SmartboardHandCursorProps {
  activeTool: EpicPenTool;
  color: string;
  size: number;
}

export const SmartboardHandCursor = forwardRef<HandCursorHandle, SmartboardHandCursorProps>(
  function SmartboardHandCursor({ activeTool, color, size }, ref) {
    const rootRef = useRef<HTMLDivElement>(null);
    const tiltRef = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);
    const [pressed, setPressedState] = useState(false);
    const visibleRef = useRef(false);
    const lastXRef = useRef<number | null>(null);
    const hideDisabled = activeTool === 'cursor' || activeTool === 'text';

    useImperativeHandle(
      ref,
      () => ({
        move(clientX: number, clientY: number) {
          if (hideDisabled) return;
          if (!visibleRef.current) {
            visibleRef.current = true;
            setVisible(true);
          }
          const el = rootRef.current;
          if (el) {
            el.style.transform = `translate3d(${clientX}px, ${clientY}px, 0)`;
          }
          const tiltEl = tiltRef.current;
          if (tiltEl) {
            const prevX = lastXRef.current ?? clientX;
            const vx = Math.max(-14, Math.min(14, clientX - prevX));
            const deg = (vx * 0.28).toFixed(2);
            tiltEl.style.transform = `rotate(${deg}deg)`;
          }
          lastXRef.current = clientX;
        },
        setPressed(nextPressed: boolean) {
          setPressedState(nextPressed);
        },
        hide() {
          if (visibleRef.current) {
            visibleRef.current = false;
            setVisible(false);
          }
          setPressedState(false);
          lastXRef.current = null;
        },
      }),
      [hideDisabled]
    );

    if (hideDisabled) return null;

    const isEraser = activeTool === 'eraser';
    const isHighlighter = activeTool === 'highlighter';
    const inkHex = color || '#FDE047';
    const nibScale = Math.max(0.85, Math.min(1.5, size / 5));

    return (
      <div
        ref={rootRef}
        data-export-skip="true"
        aria-hidden="true"
        style={{
          left: '-5px',
          top: '-5px',
          opacity: visible ? 1 : 0,
          willChange: 'transform',
        }}
        className="pointer-events-none fixed z-[9999] transition-opacity duration-100"
      >
        <div
          ref={tiltRef}
          style={{
            transformOrigin: '5px 5px',
            transition: 'transform 90ms ease-out',
          }}
        >
          <div
            style={{
              transformOrigin: '5px 5px',
              transform: pressed ? 'scale(0.95) translate(-1px, -1px)' : 'scale(1)',
              transition: 'transform 80ms ease-out',
            }}
          >
            {/* Live nib ink glow / touch ring when writing */}
            {!isEraser && (
              <div
                style={{
                  left: '1px',
                  top: '1px',
                  width: `${Math.round(9 * nibScale)}px`,
                  height: `${Math.round(9 * nibScale)}px`,
                  backgroundColor: inkHex,
                  boxShadow: pressed
                    ? `0 0 12px 3px ${inkHex}`
                    : `0 0 6px 1px ${inkHex}99`,
                  opacity: pressed ? 0.95 : 0.65,
                }}
                className="absolute rounded-full pointer-events-none"
              />
            )}

            <svg
              width="216"
              height="236"
              viewBox="0 0 240 262"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{
                filter: pressed
                  ? 'drop-shadow(2px 4px 5px rgba(0,0,0,0.45))'
                  : 'drop-shadow(5px 10px 10px rgba(0,0,0,0.42))',
              }}
            >
              <defs>
                {/* Realistic warm human skin shading */}
                <linearGradient id="sbSkinMain" x1="35" y1="30" x2="195" y2="235" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F8CFB2" />
                  <stop offset="45%" stopColor="#E9B28B" />
                  <stop offset="82%" stopColor="#D39268" />
                  <stop offset="100%" stopColor="#BA774F" />
                </linearGradient>
                <linearGradient id="sbSkinThumb" x1="30" y1="55" x2="125" y2="175" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FAD5BA" />
                  <stop offset="55%" stopColor="#E7AD86" />
                  <stop offset="100%" stopColor="#C88259" />
                </linearGradient>
                <linearGradient id="sbSkinBackFinger" x1="50" y1="65" x2="140" y2="165" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#D99870" />
                  <stop offset="100%" stopColor="#A96843" />
                </linearGradient>
                <linearGradient id="sbNail" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFF5EE" />
                  <stop offset="100%" stopColor="#F2C8B2" />
                </linearGradient>
                {/* Pen barrel metallic 3D cylindrical gradient */}
                <linearGradient id="sbPenBarrel" x1="25" y1="38" x2="45" y2="18" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#0F172A" />
                  <stop offset="42%" stopColor="#334155" />
                  <stop offset="68%" stopColor="#94A3B8" />
                  <stop offset="100%" stopColor="#1E293B" />
                </linearGradient>
                <linearGradient id="sbPenCone" x1="5" y1="10" x2="26" y2="30" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F8FAFC" />
                  <stop offset="55%" stopColor="#CBD5E1" />
                  <stop offset="100%" stopColor="#475569" />
                </linearGradient>
                {/* Soft wrist fade at bottom-right so the hand blends cleanly */}
                <linearGradient id="sbWristMaskGrad" x1="110" y1="115" x2="228" y2="250" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="white" stopOpacity="1" />
                  <stop offset="72%" stopColor="white" stopOpacity="0.96" />
                  <stop offset="100%" stopColor="white" stopOpacity="0" />
                </linearGradient>
                <mask id="sbWristFadeMask">
                  <rect x="0" y="0" width="240" height="262" fill="url(#sbWristMaskGrad)" />
                </mask>
              </defs>

              <g mask="url(#sbWristFadeMask)">
                {/* Curled Ring & Little Fingers underneath palm */}
                <path
                  d="M66 94 C54 104 54 121 67 130 L105 148 C118 153 130 144 128 131 C126 119 112 108 94 100 Z"
                  fill="url(#sbSkinBackFinger)"
                  stroke="#8C5030"
                  strokeWidth="1.2"
                />
                <path
                  d="M78 122 C66 131 67 148 80 156 L118 172 C131 176 142 167 139 154 C136 141 118 130 98 124 Z"
                  fill="url(#sbSkinBackFinger)"
                  stroke="#8C5030"
                  strokeWidth="1.2"
                />

                {/* Middle Finger supporting underneath the pen/eraser */}
                <path
                  d="M42 54 C33 58 31 70 40 78 L98 112 C113 120 128 113 132 99 C135 86 123 74 106 67 L58 52 C51 50 46 52 42 54 Z"
                  fill="url(#sbSkinBackFinger)"
                  stroke="#8F5333"
                  strokeWidth="1.2"
                />

                {isEraser ? (
                  /* Realistic Whiteboard Block Eraser held between fingers */
                  <g>
                    <path
                      d="M5 5 L38 14 L78 55 L48 76 L6 33 Z"
                      fill="#F8FAFC"
                      stroke="#64748B"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M22 10 L44 16 L82 54 L60 69 L22 30 Z"
                      fill="#0284C7"
                      stroke="#0369A1"
                      strokeWidth="1.3"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M28 16 L40 20 L74 53 L62 61 Z"
                      fill="#38BDF8"
                      opacity="0.45"
                    />
                  </g>
                ) : (
                  /* Realistic Pen / Stylus / Highlighter Barrel */
                  <g>
                    {/* Upper pen tail sticking behind index knuckle */}
                    <path
                      d="M118 88 L194 152 C199 156 199 164 194 169 C189 174 181 174 176 169 L102 106 Z"
                      fill="#1E293B"
                      stroke="#0F172A"
                      strokeWidth="1.4"
                    />
                    {/* Metallic clip & end cap */}
                    <path
                      d="M174 139 L197 158 C201 161 200 167 196 171 C192 174 186 174 182 170 L162 153 Z"
                      fill={inkHex}
                      stroke="#0F172A"
                      strokeWidth="1.2"
                    />

                    {/* Main Pen / Highlighter Barrel */}
                    {isHighlighter ? (
                      <path
                        d="M20 26 L36 14 L145 106 L126 125 Z"
                        fill={inkHex}
                        fillOpacity="0.88"
                        stroke="#0F172A"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <path
                        d="M21 25 L32 16 L146 108 L128 124 Z"
                        fill="url(#sbPenBarrel)"
                        stroke="#0F172A"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Specular barrel shine */}
                    <line
                      x1="31"
                      y1="21"
                      x2="138"
                      y2="112"
                      stroke="rgba(255,255,255,0.42)"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                    />

                    {/* Grip collar ring in active ink color */}
                    <path
                      d="M21 25 L32 16 L40 23 L29 33 Z"
                      fill={inkHex}
                      stroke="#0F172A"
                      strokeWidth="1.1"
                    />

                    {/* Metallic Nib Cone pointing directly to (5,5) */}
                    {isHighlighter ? (
                      <path
                        d="M4 5 L20 14 L29 24 L17 31 L5 13 Z"
                        fill={inkHex}
                        stroke="#0F172A"
                        strokeWidth="1.3"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <>
                        <polygon
                          points="5,5 21,16 14,27"
                          fill="url(#sbPenCone)"
                          stroke="#1E293B"
                          strokeWidth="1.2"
                          strokeLinejoin="round"
                        />
                        <polygon
                          points="14,27 21,16 32,16 21,25"
                          fill="#64748B"
                        />
                        {/* Ink Nib Tip */}
                        <circle cx="5.5" cy="5.5" r="2.5" fill={inkHex} stroke="#0F172A" strokeWidth="0.9" />
                      </>
                    )}
                  </g>
                )}

                {/* Palm & Forearm / Wrist Body */}
                <path
                  d="M74 62 C95 45 128 52 152 79 C174 103 204 146 232 186 L168 254 C135 218 96 184 74 152 C56 125 56 80 74 62 Z"
                  fill="url(#sbSkinMain)"
                  stroke="#9C5E3B"
                  strokeWidth="1.3"
                />

                {/* Soft palm shading */}
                <path
                  d="M95 112 C112 132 136 164 166 196"
                  stroke="rgba(140, 74, 40, 0.25)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Thumb gripping front/left side of pen */}
                <path
                  d="M36 52 C29 58 30 70 40 79 C55 92 72 108 86 128 C96 142 115 147 128 134 C138 124 134 105 119 92 L72 60 C58 50 44 46 36 52 Z"
                  fill="url(#sbSkinThumb)"
                  stroke="#9C5E3B"
                  strokeWidth="1.35"
                />
                {/* Thumb knuckle crease & subtle nail highlight */}
                <path
                  d="M66 76 C63 82 65 88 70 92"
                  stroke="rgba(156, 94, 59, 0.35)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <ellipse
                  cx="43"
                  cy="62"
                  rx="6.5"
                  ry="4.2"
                  transform="rotate(34 43 62)"
                  fill="url(#sbNail)"
                  stroke="rgba(156, 94, 59, 0.32)"
                  strokeWidth="0.8"
                />

                {/* Index Finger arching naturally on top of the pen barrel */}
                <path
                  d="M32 30 C27 36 28 45 36 51 C48 59 64 56 80 64 C98 72 118 86 135 104 C147 116 163 108 164 92 C164 76 146 56 122 45 C98 34 73 27 52 25 C41 24 35 26 32 30 Z"
                  fill="url(#sbSkinMain)"
                  stroke="#9C5E3B"
                  strokeWidth="1.35"
                />
                {/* Index finger knuckle lines */}
                <path
                  d="M78 36 C77 42 79 47 83 51 M113 51 C111 58 113 65 119 69"
                  stroke="rgba(156, 94, 59, 0.35)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                {/* Index fingernail with natural glossy highlight */}
                <path
                  d="M34 31 C38 28 46 29 49 33 C51 37 46 42 39 41 C34 40 31 35 34 31 Z"
                  fill="url(#sbNail)"
                  stroke="rgba(156, 94, 59, 0.35)"
                  strokeWidth="0.85"
                />
                <path
                  d="M37 32 C40 31 44 31 46 33"
                  stroke="#FFFFFF"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              </g>
            </svg>
          </div>
        </div>
      </div>
    );
  }
);
