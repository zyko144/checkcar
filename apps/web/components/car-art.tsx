'use client';

import Image from 'next/image';
import { useId, useRef, type PointerEvent, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

/** Détourage transparent et optiques dans le même repère, sans recadrage responsive. */
export function CarArt({ className }: { className?: string }) {
  const hintId = useId();
  const visualRef = useRef<HTMLDivElement>(null);
  const rotation = useRef({ x: 0, y: 0 });
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    rx: number;
    ry: number;
    width: number;
  } | null>(null);
  function paint(x: number, y: number) {
    rotation.current = { x: Math.max(-6, Math.min(6, x)), y: Math.max(-20, Math.min(20, y)) };
    if (visualRef.current) {
      visualRef.current.style.transform = `rotateX(${rotation.current.x}deg) rotateY(${rotation.current.y}deg)`;
    }
  }
  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || drag.current) return;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      rx: rotation.current.x,
      ry: rotation.current.y,
      width: event.currentTarget.clientWidth,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.dragging = 'true';
  }
  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const origin = drag.current;
    if (!origin || origin.id !== event.pointerId) return;
    paint(
      origin.rx - ((event.clientY - origin.y) / origin.width) * 20,
      origin.ry + ((event.clientX - origin.x) / origin.width) * 60,
    );
  }
  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.dataset.dragging = 'false';
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }
  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    const { x, y } = rotation.current;
    if (event.key === 'ArrowLeft') paint(x, y - 4);
    else if (event.key === 'ArrowRight') paint(x, y + 4);
    else if (event.key === 'ArrowUp') paint(x + 2, y);
    else if (event.key === 'ArrowDown') paint(x - 2, y);
    else if (['Home', 'Escape', 'Enter', ' '].includes(event.key)) paint(0, 0);
    else return;
    event.preventDefault();
  }
  return (
    <div className={cn('car-perspective', className)}>
      <button
        type="button"
        className="car-perspective-control relative block w-full"
        aria-label="Incliner la voiture"
        aria-describedby={hintId}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onKeyDown={handleKey}
        onDoubleClick={() => paint(0, 0)}
      >
        <div
          ref={visualRef}
          className="car-art car-perspective-visual relative isolate"
          aria-hidden
        >
          <div className="car-art-ground" />
          <Image
            src="/brand/checkcar-car-cutout.webp"
            alt=""
            width={1536}
            height={1024}
            sizes="(min-width: 640px) 576px, 100vw"
            preload
            className="relative h-auto w-full"
          />
          <svg
            viewBox="0 0 1536 1024"
            className="car-headlights pointer-events-none absolute inset-0 h-full w-full text-text"
            focusable="false"
          >
            {/* Coordonnées relevées sur le détourage 1536 × 1024. */}
            <g className="car-headlight-halo" fill="currentColor">
              <ellipse cx="285" cy="514" rx="68" ry="17" transform="rotate(7 285 514)" />
              <ellipse cx="1000" cy="509" rx="95" ry="18" transform="rotate(-8 1000 509)" />
            </g>
            <g fill="currentColor" className="car-headlight-lenses">
              <path d="M234 495 L272 502 L272 524 L233 519 Z M286 505 L324 510 L320 530 L285 525 Z" />
              <path d="M923 510 L963 505 L959 523 L923 528 Z M980 503 L1017 497 L1012 517 L978 521 Z M1045 491 L1080 485 L1076 507 L1043 512 Z" />
            </g>
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M228 493 L225 524 L267 534 M278 531 L335 536 L359 518 M244 480 L374 503" />
              <path d="M886 502 L1096 473 M925 535 L1005 528 M1019 531 L1087 522 L1103 491" />
            </g>
          </svg>
        </div>
      </button>
      <p id={hintId} className="mt-1 text-center text-xs text-muted">
        Glissez pour incliner · double-tap pour recentrer
        <span className="sr-only">
          . Au clavier : flèches pour incliner, touche Début pour recentrer.
        </span>
      </p>
    </div>
  );
}
