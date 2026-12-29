"use client";

import { memo, Suspense } from "react";

import { Canvas } from "@react-three/fiber";

import { Physics } from "@react-three/rapier";

import type { Stick } from "../ui/MobileControls";
import ChamberLogo from "./ChamberLogo";
import MagicDust from "./MagicDust";
import Room from "./Room";
import ArchiveTargets from "./ArchiveTargets";
import type { InteractionProps } from "@/lib/archive";
import Player from "./Player";
import CameraControls from "./CameraControls";

const cameraOptions = {
  position: [0, 1.75, 0] as [number, number, number],
  fov: 75,
  near: 0.1,
  far: 26,
};

function Scene({
  mobile,
  stick,
  active,
  dragLook,
  speedMultiplier,
  onReady,
  step,
  equip,
  equipped,
  interact,
  trail,
  onFocus,
  onInspect,
}: InteractionProps & {
  mobile: boolean;
  stick: Stick;
  step: (gait: "walking" | "sprint" | null) => void;

  speedMultiplier: number;
  onReady: (canvas: HTMLCanvasElement | null) => void;
}) {
  return (
    <Canvas
      style={{ touchAction: "none" }}
      dpr={[1, mobile ? 1.15 : 1.5]}
      camera={cameraOptions}
      gl={{
        antialias: true,
      }}
    >
      <color attach="background" args={["#08070d"]} />

      <fogExp2 attach="fog" args={["#29233f", 0.083]} />
      <MagicDust mobile={mobile} />
      <Suspense fallback={null}>
        <ChamberLogo />
      </Suspense>

      <directionalLight position={[6, 5, -1]} color="#9cafff" intensity={1.05} />

      <pointLight position={[4.1, 3.6, 0]} color="#a267ff" intensity={9} distance={7} />

      <Suspense fallback={null}>
        <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60} paused={!active}>
          <Room />
          <Player stick={stick} step={step} active={active} speedMultiplier={speedMultiplier} />
          <ArchiveTargets
            equipped={equipped}
            equip={equip}
            interact={interact}
            trail={trail}
            active={active}
            dragLook={dragLook}
            onFocus={onFocus}
            onInspect={onInspect}
          />
        </Physics>

        <hemisphereLight intensity={1.08} color="#c7c7ff" groundColor="#855872" />

        <CameraControls active={active} dragLook={dragLook} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}

export default memo(Scene);
