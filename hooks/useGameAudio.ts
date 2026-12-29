import { useCallback, useEffect, useRef, useState } from "react";
import { GameAudio, type Levels, type Gait, type Playback } from "@/lib/gameAudio";

export function useGameAudio(mode: Playback) {
  const [levels, setLevels] = useState<Levels>({
    master: 0.75,
    ambience: 0.55,
    effects: 0.85,
    muted: false,
  });
  const engine = useRef<GameAudio | null>(null);
  const unlock = useCallback(() => {
    if (!window.AudioContext) return;
    try {
      engine.current ??= new GameAudio();
      engine.current.unlock();
    } catch (err) {
      console.warn("Audio unavailable", err);
    }
  }, []);
  useEffect(() => {
    const sync = () => engine.current?.mix(levels, mode, !document.hidden && document.hasFocus());
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
    };
  }, [levels, mode]);
  useEffect(
    () => () => {
      engine.current?.dispose();
      engine.current = null;
    },
    [],
  );
  const step = useCallback((gait: Gait | null) => engine.current?.step(gait), []);
  const toggle = useCallback(() => {
    unlock();
    setLevels((current) => ({ ...current, muted: !current.muted }));
  }, [unlock]);
  return { levels, setLevels, step, unlock, toggle };
}
