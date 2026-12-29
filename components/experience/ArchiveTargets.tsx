import { useGLTF, Billboard } from "@react-three/drei";
import { useThree, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Raycaster,
  Vector2,
  Vector3,
  Mesh,
  Quaternion,
  type Intersection,
  type Object3D,
} from "three";
import { archive, sections, type Section, type InteractionProps } from "@/lib/archive";

export default function ArchiveTargets({ active, dragLook, onFocus, onInspect }: InteractionProps) {
  const { scene } = useGLTF("/models/room.glb");
  const { gl, camera } = useThree();
  const focused = useRef<Section | null>(null);
  const pick = useMemo(() => {
    const meshes: Mesh[] = [];
    const ids = new Map<Object3D, Section>();
    scene.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      meshes.push(m);
      const id = sections.find((s) => archive[s].match.test(m.parent?.name ?? ""));
      if (id) ids.set(m, id);
    });
    const ray = new Raycaster(),
      pointer = new Vector2(),
      hits: Intersection[] = [];
    const markers = sections.map((id) => ({ id, point: new Vector3(...archive[id].anchor) }));
    ray.far = 3.25;
    return (x = 0, y = 0) => {
      camera.updateMatrixWorld();
      ray.setFromCamera(pointer.set(x, y), camera);
      hits.splice(0);
      ray.intersectObjects(meshes, false, hits);
      const first = hits[0];
      const target = first && ids.get(first.object);
      if (target) return target;
      // Also accept the floating seal, but never through nearer scenery.
      for (const { id, point } of markers) {
        if (
          ray.ray.origin.distanceTo(point) <=
            Math.min(ray.far, first?.distance ?? Infinity) + 0.01 &&
          ray.ray.distanceSqToPoint(point) < 0.012
        )
          return id;
      }
      return null;
    };
  }, [scene, camera]);

  const lastPosition = useRef(new Vector3());
  const lastRotation = useRef(new Quaternion());
  const dirty = useRef(true);
  const elapsed = useRef(0);
  useFrame((_, dt) => {
    if (!active) return;
    elapsed.current += dt;
    if (elapsed.current < 0.05) return;
    elapsed.current = 0;
    if (
      !dirty.current &&
      camera.position.equals(lastPosition.current) &&
      camera.quaternion.equals(lastRotation.current)
    )
      return;
    lastPosition.current.copy(camera.position);
    lastRotation.current.copy(camera.quaternion);
    dirty.current = false;
    const id = pick();
    if (id !== focused.current) {
      focused.current = id;
      onFocus(id);
    }
  });
  useEffect(() => {
    if (!active) return;
    const canvas = gl.domElement;
    let startX = 0,
      startY = 0;
    function down(e: MouseEvent) {
      startX = e.clientX;
      startY = e.clientY;
    }
    function click(e: MouseEvent) {
      if (e.button !== 0) return;
      let id;
      if (dragLook) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) return;
        const r = canvas.getBoundingClientRect();
        id = pick(
          ((e.clientX - r.left) * 2) / r.width - 1,
          1 - ((e.clientY - r.top) * 2) / r.height,
        );
      } else if (document.pointerLockElement === canvas) id = pick();
      if (id) onInspect(id);
    }
    function key(e: KeyboardEvent) {
      if (e.code !== "KeyE" || e.repeat) return;
      const id = pick();
      if (id) onInspect(id);
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("click", click);
    window.addEventListener("keydown", key);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("click", click);
      window.removeEventListener("keydown", key);
      dirty.current = true;
      focused.current = null;
      onFocus(null);
    };
  }, [active, dragLook, gl, onFocus, onInspect, pick]);
  return (
    active &&
    sections.map((id) => (
      <Billboard key={id} position={archive[id].anchor}>
        <mesh>
          <ringGeometry args={[0.067, 0.079, 4]} />
          <meshBasicMaterial color="#ffda81" toneMapped={false} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.026, 4]} />
          <meshBasicMaterial color="#fff7ba" toneMapped={false} />
        </mesh>
      </Billboard>
    ))
  );
}
