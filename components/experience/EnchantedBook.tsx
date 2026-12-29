import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Group, Mesh, Vector3, type MeshStandardMaterial } from "three";
import { magicalBook } from "@/lib/archive";

// Bind the original pages to their spine, keeping the cached GLB untouched.
export function useEnchantedBook(scene: Group, active: boolean) {
  const book = useMemo(() => {
    scene.updateMatrixWorld(true);
    const binding = new Group();
    const page = new Group();
    binding.add(page);
    const spine = new Vector3(1.397, 0.837, 0.07);
    const parts: Mesh[] = [];
    let material: MeshStandardMaterial | undefined;
    scene.traverse((source) => {
      if (!(source instanceof Mesh) || !magicalBook.test(source.parent?.name ?? "")) return;
      const part = source.clone(false);
      source.matrixWorld.decompose(part.position, part.quaternion, part.scale);
      part.position.sub(spine);
      if (!material) {
        material = (source.material as MeshStandardMaterial).clone();
        material.emissiveMap = material.map;
        material.emissive.set("#e5ac63");
        material.emissiveIntensity = 0.72;
      }
      part.material = material;
      (source.parent?.name === "page3_low" ? page : binding).add(part);
      parts.push(part);
    });
    // Both covers sit on the gallery desk at y = 1.953.
    binding.position.set(6.78, 1.989, 0.015);
    binding.updateMatrixWorld(true);
    return { binding, page, parts, material };
  }, [scene]);
  useEffect(() => () => book.material?.dispose(), [book]);
  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.elapsedTime;
    book.page.rotation.set(0.35 + 0.49 * Math.sin(t * 1.28) + 0.055 * Math.sin(t * 3.84), 0, 0);
  });
  return book;
}
