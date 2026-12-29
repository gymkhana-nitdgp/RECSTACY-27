"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

import { useGameAudio } from "@/hooks/useGameAudio";
import { archive, type MapPoint, type Section } from "@/lib/archive";
import InspectionPanel from "./ui/InspectionPanel";
import MobileControls, { Stick } from "./ui/MobileControls";
import Crosshair from "./ui/Crosshair";
import GameUI from "./ui/GameUI";

const Scene = dynamic(() => import("./experience/Scene"), { ssr: false });

export default function Experience() {
  const [mode, setMode] = useState<"ready" | "playing" | "drag" | "paused" | Section>("ready");
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [error, setError] = useState("");
  const [preferDrag, setPreferDrag] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [stick] = useState(() => new Stick());
  function enterTouch() {
    unlock();
    setError("");
    setMobile(true);
    setPreferDrag(true);
    setMode("drag");
  }
  const entered = mode !== "ready";
  const paused = mode === "paused";

  const [speed, setSpeed] = useState(1);

  const active = mode === "playing" || mode === "drag";
  const [equipped, equip] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const interact = useRef<(() => void) | null>(null);
  const { unlock, step, levels, setLevels, toggle } = useGameAudio(
    !entered ? "ready" : paused ? "paused" : active ? "active" : "inspecting",
  );
  const trail = useRef<MapPoint[]>([]);
  const [route, setRoute] = useState<MapPoint[]>([]);
  const inspect = useCallback((section: Section) => {
    if (section === "atlas") setRoute(trail.current.slice());
    setMode(section);
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);
  function resume() {
    if (preferDrag) {
      unlock();
      setMode("drag");
    } else {
      setMode("paused");
      void requestLock();
    }
  }

  useEffect(() => {
    if (!canvas) return;
    function pause() {
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      setMode((current) => (current === "playing" || current === "drag" ? "paused" : current));
    }
    function sync() {
      if (document.pointerLockElement === canvas && document.hasFocus() && !document.hidden) {
        setPreferDrag(false);
        setError("");
        setMode("playing");
      } else pause();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") pause();
    }
    function visibility() {
      if (document.hidden) pause();
    }
    function failed() {
      setError("Mouse capture failed. Wait a moment and click again.");
    }
    document.addEventListener("pointerlockchange", sync);
    document.addEventListener("pointerlockerror", failed);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", pause);
    window.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerlockchange", sync);
      document.removeEventListener("pointerlockerror", failed);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", pause);
      window.removeEventListener("keydown", escape);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, [canvas]);

  async function requestLock() {
    if (!canvas) return;
    unlock();
    if (!canvas.requestPointerLock) {
      setError("This browser does not support mouse capture. Use a desktop browser.");
      return;
    }
    try {
      await canvas.requestPointerLock();
    } catch {
      setError("Mouse capture failed. Wait a moment and click again.");
    }
  }

  useEffect(() => {
    if (!active) return;
    function mute(e: KeyboardEvent) {
      if (e.code === "KeyM" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) toggle();
    }
    window.addEventListener("keydown", mute);
    return () => window.removeEventListener("keydown", mute);
  }, [active, toggle]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-black">
      <Scene
        equipped={equipped}
        equip={equip}
        interact={interact}
        trail={trail}
        stick={stick}
        mobile={mobile}
        speedMultiplier={speed}
        active={active}
        onFocus={setFocus}
        onInspect={inspect}
        step={step}
        dragLook={mode === "drag"}
        onReady={setCanvas}
      />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(7,4,19,.42)_100%)]"
      />
      {active && mobile && (
        <MobileControls
          stick={stick}
          pause={() => setMode("paused")}
          actionLabel={focus}
          inspect={focus ? () => interact.current?.() : undefined}
        />
      )}
      {active && equipped && mobile && (
        <button
          className="absolute top-6 left-1/2 z-30 -translate-x-1/2 rounded-full border border-amber-200/45 bg-black/60 px-4 py-3 text-sm text-amber-100"
          onClick={() => equip(false)}
        >
          Return wand
        </button>
      )}
      {active && <Crosshair focused={!!focus && !equipped} />}
      {active && focus && !mobile && (
        <div className="pointer-events-none absolute inset-x-0 top-[56%] z-20 text-center">
          <span className="rounded-sm border border-amber-300/40 bg-black/85 px-4 py-2 text-sm text-amber-100">
            {focus} · E or click{equipped && " · Q to return wand"}
          </span>
        </div>
      )}
      {mode in archive && (
        <InspectionPanel route={route} section={mode as Section} close={resume} />
      )}
      {error && (!entered || paused) && (
        <div
          role="alert"
          className="absolute inset-x-0 bottom-4 z-[60] mx-auto w-fit rounded-lg bg-black/90 p-3 text-center text-amber-100"
        >
          <p>{error}</p>
          <button
            className="mt-2 underline"
            onClick={() => {
              unlock();
              setError("");
              setPreferDrag(true);
              setMode("drag");
            }}
          >
            Continue with drag to look
          </button>
        </div>
      )}

      {/* Enter screen */}
      {!entered && (
        <div className="absolute inset-0 z-40 flex flex-col gap-3 items-center justify-center bg-black/45 px-4">
          <button
            disabled={!canvas}
            onClick={(e) => {
              if (
                (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === "touch") ||
                window.matchMedia("(pointer:coarse)").matches
              )
                enterTouch();
              else void requestLock();
            }}
            className="border border-amber-300/50 px-10 py-4 tracking-[0.3em] text-amber-200 hover:bg-amber-200 hover:text-black"
          >
            {canvas ? "ENTER THE CHAMBER" : "PREPARING THE CHAMBER…"}
          </button>
          {canvas && (
            <button onClick={enterTouch} className="px-5 py-3 text-sm text-amber-100/90">
              Use touch controls
            </button>
          )}
        </div>
      )}

      {/* Top-right audio button */}
      {entered && (
        <button
          onClick={toggle}
          aria-pressed={levels.muted}
          title="Toggle sound (M)"
          className="absolute right-6 top-6 z-30 rounded-xl border border-white/10 bg-black/50 p-3 text-amber-200 backdrop-blur-xl"
          aria-label="Toggle sound"
        >
          {levels.muted || !levels.master ? "Muted" : "♫"}
        </button>
      )}

      {paused && preferDrag && !mobile && (
        <button
          onClick={requestLock}
          className="absolute top-3 left-3 z-[55] bg-black/80 p-2 text-amber-100"
        >
          Retry mouse capture
        </button>
      )}
      <GameUI
        paused={paused}
        onResume={resume}
        levels={levels}
        setLevels={setLevels}
        toggle={toggle}
        speed={speed}
        setSpeed={setSpeed}
      />
    </main>
  );
}
