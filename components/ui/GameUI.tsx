"use client";

import Image from "next/image";
import { emblemSrc } from "@/lib/branding";
import type { Levels } from "@/lib/gameAudio";
import Link from "next/link";
import { useState } from "react";

interface Props {
  paused: boolean;
  onResume: () => void;
  levels: Levels;
  setLevels: (levels: Levels) => void;
  toggle: () => void;
  speed: number;
  setSpeed: (v: number) => void;
}

export default function GameUI({
  paused,
  onResume,
  levels,
  setLevels,
  toggle,
  speed,
  setSpeed,
}: Props) {
  const [showInstructions, setShowInstructions] = useState(false);

  if (!paused) return null;

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget) onResume();
      }}
      className="absolute inset-0 z-50 flex overflow-y-auto items-center-safe justify-center bg-[#08070c]/85 px-4 backdrop-blur-md"
    >
      <div className="w-full max-w-lg rounded-2xl border border-amber-100/10 bg-[#15121b] p-7 text-white shadow-2xl">
        <Image
          src={emblemSrc}
          alt="RECstacy"
          width={56}
          height={56}
          className="float-right ml-2 rounded-full"
          unoptimized
        />
        <p className="text-[10px] tracking-[0.4em] text-amber-400">THE ARCANE ARCHIVES</p>

        <h1 className="mt-3 font-serif text-4xl">Exploration Paused</h1>

        <p className="mt-2 text-sm text-white/40">Take a moment before returning to the chamber.</p>

        <button
          onClick={onResume}
          className="mt-7 w-full rounded-lg bg-amber-200 py-3 font-semibold tracking-widest text-black transition hover:bg-amber-100"
        >
          RESUME EXPLORATION
        </button>

        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl text-amber-100">Sound</h2>
            <button
              onClick={toggle}
              aria-pressed={levels.muted}
              className="rounded-md border border-amber-100/25 px-3 py-2 text-xs text-amber-200"
            >
              {levels.muted ? "Unmute" : "Mute all"}
            </button>
          </div>
          {(["master", "ambience", "effects"] as const).map((channel) => {
            const label = {
              master: "Master Volume",
              ambience: "Ambient Sound",
              effects: "Sound Effects",
            }[channel];
            return (
              <label key={channel} className="block text-sm">
                <span className="flex justify-between">
                  {label}
                  <span className="tabular-nums text-amber-300">
                    {Math.round(levels[channel] * 100)}%
                  </span>
                </span>
                <input
                  aria-label={label}
                  type="range"
                  min="0"
                  max="1"
                  step=".01"
                  value={levels[channel]}
                  onChange={(e) => setLevels({ ...levels, [channel]: Number(e.target.value) })}
                  className="h-7 w-full accent-amber-300"
                />
              </label>
            );
          })}
          <div className="border-t border-white/10 pt-4">
            <div className="flex justify-between text-sm">
              <label htmlFor="speed">Movement Speed</label>
              <span className="text-amber-300">{Math.round(speed * 100)}%</span>
            </div>

            <input
              type="range"
              id="speed"
              min="0.5"
              max="1.5"
              step="0.05"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="mt-3 w-full accent-amber-300"
            />
          </div>
        </div>

        <div className="mt-7 border-t border-white/10 pt-5">
          <button
            onClick={() => setShowInstructions(!showInstructions)}
            className="w-full py-2 text-left text-sm text-amber-200"
          >
            {showInstructions ? "Hide" : "Show"} controls & instructions
          </button>

          {showInstructions && (
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-white/60">
              <p className="col-span-2">
                Touch — Move with the left joystick, swipe to look and tap a gold diamond to
                inspect.
              </p>
              <p>W A S D — Move</p>
              <p>Mouse — Look</p>
              <p>SPACE — Jump</p>
              <p>SHIFT — Sprint</p>
              <p>ESC — Pause</p>
              <p>M — Mute sound</p>
              <p>E / Click — Interact</p>
              <p className="col-span-2">
                Tap, click or press E to pick up any closed book on a shelf or table, then aim and
                repeat to throw it. Press Q to drop it. Use the same interaction to blow out or
                relight a candle.
              </p>
              <p className="col-span-2">
                Pick up the blue-tipped wand beside the atlas. Aim and interact to cast a spell.
                Spells toss books and toggle candle flames. Press Q or tap Return wand to put it
                back.
              </p>
              <p className="col-span-2">
                The left shelf’s hourglass opens Itinerary. The right shelf’s lyre opens Events.
                Inspect the winged letter on the central desk for Contact Us, or unfold the atlas to
                find your way. The enchanted book under the window opens About Us, the staff opens
                Artists and the gate opens Sponsors.
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-between gap-4 border-t border-white/10 pt-5 text-xs">
          <Link href="/" className="text-white/60 hover:text-white">
            <span className="inline-flex items-center gap-1">
              <span>⌂</span> Homepage
            </span>
          </Link>

          <div className="flex gap-4">
            {/* Replace with your actual social URLs */}
            <a href="[INSTAGRAM_URL]" target="_blank" rel="noreferrer">
              Instagram
            </a>

            <a href="[YOUTUBE_URL]" target="_blank" rel="noreferrer">
              YouTube
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
