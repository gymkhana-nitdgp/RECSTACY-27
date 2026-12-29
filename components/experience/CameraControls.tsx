"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Euler, MathUtils } from "three";

export default function CameraControls({
  active,
  dragLook,
  onReady,
}: {
  dragLook: boolean;
  active: boolean;
  onReady: (canvas: HTMLCanvasElement | null) => void;
}) {
  const { camera, gl } = useThree();
  const canvas = gl.domElement;

  useEffect(() => {
    // Apply the spawn heading once, outside React canvas prop updates.
    camera.rotation.set(0, -1.3735, 0, "YXZ");
    onReady(canvas);
    return () => onReady(null);
  }, [camera, canvas, onReady]);

  useEffect(() => {
    if (!active) return;
    const rotation = new Euler().setFromQuaternion(camera.quaternion, "YXZ");
    const limit = Math.PI / 2 - 0.3;
    function rotate(dx: number, dy: number, sensitivity: number) {
      rotation.y -= dx * sensitivity;
      rotation.x = MathUtils.clamp(rotation.x - dy * sensitivity, -limit, limit);
      camera.quaternion.setFromEuler(rotation);
    }
    if (!dragLook) {
      // Ignore the synthetic recenter event on capture and cursor warps.
      const acquired = performance.now();
      function locked(e: MouseEvent) {
        if (
          document.pointerLockElement !== canvas ||
          !document.hasFocus() ||
          performance.now() - acquired < 60
        )
          return;
        if (Math.max(Math.abs(e.movementX), Math.abs(e.movementY)) > 240) return;
        rotate(e.movementX, e.movementY, 0.0016);
      }
      document.addEventListener("mousemove", locked);
      return () => document.removeEventListener("mousemove", locked);
    }

    let id: number | null = null,
      x = 0,
      y = 0;
    function start(e: PointerEvent) {
      if (id !== null || e.button !== 0) return;
      id = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      canvas.setPointerCapture(id);
    }
    function move(e: PointerEvent) {
      if (e.pointerId !== id) return;
      rotate(e.clientX - x, e.clientY - y, e.pointerType === "touch" ? 0.004 : 0.0016);
      x = e.clientX;
      y = e.clientY;
    }
    function end(e: PointerEvent) {
      if (e.pointerId === id) id = null;
    }
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("lostpointercapture", end);
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("lostpointercapture", end);
      if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    };
  }, [active, camera, canvas, dragLook]);
  return null;
}
