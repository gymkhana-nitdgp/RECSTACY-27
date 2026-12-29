"use client";

import { useEffect, useRef, type PointerEvent } from "react";

export class Stick {
  x = 0;
  forward = 0;
  private jump = false;
  move(x: number, forward: number) {
    this.x = x;
    this.forward = forward;
  }
  requestJump() {
    this.jump = true;
  }
  consumeJump() {
    const jump = this.jump;
    this.jump = false;
    return jump;
  }
  reset() {
    this.move(0, 0);
    this.jump = false;
  }
}
type Props = { actionLabel: string | null; stick: Stick; pause: () => void; inspect?: () => void };

export default function MobileControls({ stick, pause, inspect, actionLabel }: Props) {
  const thumb = useRef<HTMLSpanElement>(null);
  const pointer = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0, radius: 1 });
  useEffect(() => {
    return () => stick.reset();
  }, [stick]);
  function move(e: PointerEvent) {
    if (pointer.current !== e.pointerId) return;
    const { x, y, radius } = origin.current;
    const dx = e.clientX - x,
      dy = e.clientY - y;
    const length = Math.hypot(dx, dy);
    const scale = Math.min(1, radius / Math.max(1, length));
    if (thumb.current)
      thumb.current.style.transform = "translate(" + dx * scale + "px," + dy * scale + "px)";
    const speed = Math.max(0, Math.min(1, (length / radius - 0.12) / 0.88));
    stick.move((dx * speed) / Math.max(1, length), (-dy * speed) / Math.max(1, length));
  }
  function down(e: PointerEvent) {
    if (pointer.current !== null) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2, radius: r.width * 0.32 };
    move(e);
  }
  function reset(e: PointerEvent) {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    stick.move(0, 0);
    if (thumb.current) thumb.current.style.transform = "";
  }
  // Keep both thumbs above the home gesture area and inset on wider screens.
  const bottom = "max(clamp(38px,9dvh,90px),calc(env(safe-area-inset-bottom) + 20px))";
  const inset = "clamp(22px,7vw,80px)";
  const button =
    "pointer-events-auto min-h-12 min-w-12 rounded-full border border-amber-200/45 bg-[#120f20]/80 px-4 text-sm text-amber-100 active:bg-amber-900";
  return (
    <div className="pointer-events-none absolute inset-0 z-30 touch-none select-none">
      <button onClick={pause} aria-label="Pause" className={button + " absolute top-6 left-6"}>
        Ⅱ
      </button>
      <div
        role="group"
        aria-label="Movement joystick"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={reset}
        onPointerCancel={reset}
        onLostPointerCapture={reset}
        className="pointer-events-auto absolute grid size-[clamp(112px,29vmin,148px)] touch-none place-items-center rounded-full border border-amber-200/40 bg-black/30 shadow-inner"
        style={{
          left: "max(" + inset + ",calc(env(safe-area-inset-left) + 12px))",
          bottom,
        }}
      >
        <span className="absolute inset-[14%] rounded-full border border-dashed border-amber-100/25" />
        <span
          ref={thumb}
          className="size-[36%] rounded-full border border-amber-100/80 bg-amber-200/35 shadow-[0_0_18px_#efb55244]"
        />
      </div>
      <div
        className="absolute flex h-[clamp(112px,29vmin,148px)] flex-col items-end justify-end"
        style={{
          right: "max(" + inset + ",calc(env(safe-area-inset-right) + 12px))",
          bottom,
        }}
      >
        {inspect && (
          <button
            className={
              button +
              " absolute bottom-[clamp(84px,20vmin,98px)] right-[clamp(20px,5vw,54px)] h-14"
            }
            onClick={inspect}
          >
            {actionLabel}
          </button>
        )}
        <button
          className={button + " mb-1 size-[clamp(66px,16vmin,80px)]"}
          onClick={() => {
            stick.requestJump();
          }}
        >
          Jump
        </button>
      </div>
    </div>
  );
}
