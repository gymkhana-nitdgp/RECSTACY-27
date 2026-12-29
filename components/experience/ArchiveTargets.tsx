import { useWingedLetter } from "./WingedLetter";
import { useGLTF, Billboard } from "@react-three/drei";
import { useThree, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { Box3, Raycaster, Vector2, Vector3, Mesh, type Object3D } from "three";
import { useShelfOptions } from "./ShelfOptions";
import { useEnchantedBook } from "./EnchantedBook";
import Wand, { wandRest, type Cast } from "./Wand";
import CandleFlame, { candles, tabletop } from "./CandleFlame";
import { useLooseBooks } from "./LooseBooks";
import { useChamberMap } from "./ChamberMap";
import {
  archive,
  looseBook,
  magicalBook,
  sections,
  type Section,
  type InteractionProps,
} from "@/lib/archive";

const seals = sections.map((id) => ({ id, anchor: archive[id].anchor }));

export default function ArchiveTargets({
  equipped,
  equip,
  interact,
  trail,
  active,
  dragLook,
  onFocus,
  onInspect,
}: InteractionProps) {
  const { scene } = useGLTF("/models/room.glb");
  const { gl, camera } = useThree();
  const cast = useRef<Cast | null>(null);
  const map = useChamberMap();
  const letter = useWingedLetter(active);
  const shelves = useShelfOptions();
  const enchantedBook = useEnchantedBook(scene, active);
  const { books, held, release, take, activate, objects } = useLooseBooks(scene);
  const [out, setOut] = useState<Set<number>>(() => new Set());
  const focused = useRef<string | null>(null);
  const pick = useMemo(() => {
    const meshes: Mesh[] = [map, letter.hit, ...enchantedBook.parts];
    const ids = new Map<Object3D, Section>([
      [map, "atlas"],
      [letter.hit, "contact"],
    ]);
    for (const part of enchantedBook.parts) ids.set(part, "about");
    for (const { hit, id } of shelves) {
      meshes.push(hit);
      ids.set(hit, id);
    }
    const markers = seals.map(({ id, anchor }) => {
      const point = new Vector3(...anchor);
      const bounds = new Box3().expandByPoint(point).expandByScalar(0.11);
      if (id === "contact") bounds.expandByObject(letter.hit);
      if (id === "atlas") bounds.expandByObject(map);
      if (id === "about") bounds.expandByObject(enchantedBook.binding).expandByScalar(0.12);
      const shelf = shelves.find((shelf) => shelf.id === id);
      if (shelf) bounds.union(shelf.bounds);
      return { id, point, bounds };
    });
    scene.updateMatrixWorld(true);
    scene.traverse((m) => {
      if (!(m instanceof Mesh) || magicalBook.test(m.parent?.name ?? "")) return;
      if (looseBook.test(m.parent?.name ?? "")) return;
      meshes.push(m);
      const marker = markers.find(({ id }) => {
        const pattern = archive[id].match;
        return pattern?.test(m.name) || pattern?.test(m.parent?.name ?? "");
      });
      if (marker) {
        ids.set(m, marker.id);
        marker.bounds.expandByObject(m);
      }
    });
    const volumes = books.map(({ mesh }) => mesh);
    const wax = candles.map(
      ([x, y, z], i) =>
        new Box3(
          new Vector3(x - 0.078, i < 3 ? y - 0.23 : tabletop, z - 0.078),
          new Vector3(x + 0.078, y + 0.17, z + 0.078),
        ),
    );
    const wandBox = new Box3().setFromCenterAndSize(wandRest, new Vector3(0.8, 0.16, 0.19));
    const pointOnWand = new Vector3();
    const pointOnWax = new Vector3();
    const closeRay = new Raycaster(undefined, undefined, 0, 3.25),
      spellRay = new Raycaster(undefined, undefined, 0, 14),
      pointer = new Vector2();
    return (x = 0, y = 0, destination?: Vector3) => {
      const ray = destination ? spellRay : closeRay;
      camera.updateMatrixWorld();
      ray.setFromCamera(pointer.set(x, y), camera);
      const book = ray.intersectObjects(volumes, false)[0];
      const wandDistance =
        !destination && ray.ray.intersectBox(wandBox, pointOnWand)
          ? pointOnWand.distanceTo(ray.ray.origin)
          : Infinity;
      let candle = -1;
      let nearest = Math.min(destination ? ray.far : 2.5, book?.distance ?? Infinity);
      wax.forEach((bounds, i) => {
        if (!ray.ray.intersectBox(bounds, pointOnWax)) return;
        const distance = ray.ray.origin.distanceTo(pointOnWax);
        if (distance < nearest) {
          nearest = distance;
          candle = i;
        }
      });
      // Test the room only for potential hits, so walls still block interaction.
      const possible = markers.some(
        ({ bounds }) =>
          bounds.distanceToPoint(ray.ray.origin) <= ray.far + 0.01 && ray.ray.intersectsBox(bounds),
      );
      if (!destination && wandDistance > ray.far && !possible && !book && candle < 0) return null;
      const first = ray.intersectObjects(meshes, false)[0];
      const obstacle = first?.distance ?? Infinity;
      if (destination) {
        ray.ray.at(Math.min(ray.far, obstacle, book?.distance ?? Infinity), destination);
      }
      if (wandDistance <= Math.min(ray.far, obstacle, book?.distance ?? Infinity)) return "wand";
      if (candle >= 0 && nearest <= obstacle + 0.015) {
        if (destination) ray.ray.at(nearest, destination);
        return candle;
      }
      if (book && book.distance <= obstacle) return book.object as Mesh;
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
  }, [scene, camera, map, books, enchantedBook, shelves, letter]);

  const toggleCandle = useCallback((index: number) => {
    setOut((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }, []);

  const act = useCallback(
    (x = 0, y = 0) => {
      if (!active) return;
      if (held) return release(true);
      if (equipped) {
        const end = new Vector3();
        const target = pick(x, y, end);
        const force = end.clone().sub(camera.position).normalize().multiplyScalar(3);
        force.y = 4.2;
        cast.current?.(end, () => {
          if (typeof target === "number") toggleCandle(target);
          if (target instanceof Mesh) {
            const body = activate(target)?.body.current;
            if (body) {
              body.setLinvel(force, true);
              body.setAngvel({ x: 4, y: 6, z: -2 }, true);
            }
          }
        });
        return;
      }
      const target = pick(x, y);
      if (target === "wand") equip(true);
      else if (target instanceof Mesh) take(target);
      else if (typeof target === "number") toggleCandle(target);
      else if (target) onInspect(target);
    },
    [active, held, release, equipped, equip, activate, camera, pick, take, onInspect, toggleCandle],
  );
  useImperativeHandle(interact, () => act, [act]);

  const elapsed = useRef(0);
  useFrame((_, dt) => {
    if (!active) return;
    elapsed.current += dt;
    if (elapsed.current < 0.05) return;
    elapsed.current = 0;
    // The atlas projects +X upward and +Z right at 52 units per metre.
    const x = 500 + camera.position.z * 52;
    const y = 425 - camera.position.x * 52;
    const path = trail.current;
    const last = path.at(-1);
    if (!last || Math.hypot(x - last.x, y - last.y) >= 15) {
      path.push({ x, y });
      if (path.length > 48) path.shift();
    }
    // A tossed book can enter the crosshair even when the camera is still.
    const target = held || equipped ? null : pick();
    const label = equipped
      ? "Cast spell"
      : target === "wand"
        ? "Take wand"
        : held
          ? "Throw book"
          : target instanceof Mesh
            ? "Pick up book"
            : typeof target === "number"
              ? out.has(target)
                ? "Relight"
                : "Blow out"
              : target
                ? archive[target].title
                : null;
    for (const { metal, id } of shelves) {
      metal.emissive.set(target === id ? "#a96419" : "#57300e");
    }
    if (label !== focused.current) {
      focused.current = label;
      onFocus(label);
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
      if (dragLook) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) return;
        const r = canvas.getBoundingClientRect();
        act(((e.clientX - r.left) * 2) / r.width - 1, 1 - ((e.clientY - r.top) * 2) / r.height);
      } else if (document.pointerLockElement === canvas) act();
    }
    function key(e: KeyboardEvent) {
      if (e.repeat) return;
      if (e.code === "KeyE") act();
      if (e.code === "KeyQ" && equipped) equip(false);
      if (e.code === "KeyQ" && held) release(false);
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("click", click);
    window.addEventListener("keydown", key);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("click", click);
      window.removeEventListener("keydown", key);
      focused.current = null;
      onFocus(null);
    };
  }, [active, dragLook, gl, onFocus, act, held, release, equip, equipped]);
  return (
    <>
      {objects}
      {shelves.map(({ id, model }) => (
        <primitive key={id} object={model} />
      ))}
      <Wand equipped={equipped} active={active} cast={cast} />
      <CandleFlame out={out} />
      <primitive object={letter.model} />
      <primitive object={map} />
      <primitive object={enchantedBook.binding} />
      {active &&
        seals.map(({ id, anchor }) => (
          <Billboard key={id + anchor[0]} position={anchor}>
            <mesh>
              <ringGeometry args={[0.067, 0.079, 4]} />
              <meshBasicMaterial color="#ffda81" toneMapped={false} />
            </mesh>
            <mesh>
              <circleGeometry args={[0.026, 4]} />
              <meshBasicMaterial color="#fff7ba" toneMapped={false} />
            </mesh>
          </Billboard>
        ))}
    </>
  );
}
