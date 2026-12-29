import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { archive } from "@/lib/archive";

export function useWingedLetter(active: boolean) {
  const paper = useTexture("/images/letter.svg", (texture) => {
    texture.colorSpace = SRGBColorSpace;
  });
  const letter = useMemo(() => {
    const [x, y, z] = archive.contact.anchor;
    const model = new Group();
    model.position.set(x, y - 0.31, z);
    model.rotation.set(-0.32, -Math.PI / 2 - 0.18, 0, "YXZ");
    const body = new Mesh(
      new BoxGeometry(0.32, 0.2, 0.018),
      new MeshStandardMaterial({ color: "#c58341" }),
    );
    const flap = new Mesh(
      new PlaneGeometry(0.32, 0.2),
      new MeshBasicMaterial({ map: paper, toneMapped: false }),
    );
    flap.position.z = 0.01;
    const wax = new Mesh(
      new CylinderGeometry(0.034, 0.038, 0.016, 16),
      new MeshStandardMaterial({ color: "#be2517", emissive: "#781017" }),
    );
    wax.rotation.x = Math.PI / 2;
    wax.position.set(0, -0.015, 0.019);
    const stamp = new Mesh(
      new CylinderGeometry(0.018, 0.018, 0.004, 4),
      new MeshBasicMaterial({ color: "#ffda82" }),
    );
    stamp.rotation.x = Math.PI / 2;
    stamp.position.set(0, -0.015, 0.029);
    model.add(body, flap, wax, stamp);
    const wings = [-1, 1].map((side) => {
      const feathers = Array.from({ length: 5 }, (_, i) => {
        const length = 0.105 - i * 0.011;
        const angle = 0.88 - i * 0.225;
        return new SphereGeometry(1, 12, 8)
          .scale(length, 0.023, 0.011)
          .rotateZ(side * angle)
          .translate(
            side * length * Math.cos(angle),
            length * Math.sin(angle) - i * 0.012,
            -i * 0.004,
          );
      });
      const wing = new Mesh(
        mergeGeometries(feathers),
        new MeshStandardMaterial({ color: "#fff3c7", emissive: "#c48539", roughness: 0.5 }),
      );
      wing.position.set(0.144 * side, 0.043, 0);
      model.add(wing);
      return wing;
    });
    // A fixed target covers the flight arc so the envelope stays easy to tap.
    const hit = new Mesh(new BoxGeometry(0.18, 0.32, 0.56), flap.material);
    hit.position.copy(model.position);
    hit.updateMatrixWorld();
    return { model, hit, wings };
  }, [paper]);
  useEffect(
    () => () => {
      letter.hit.geometry.dispose();
      letter.model.children.forEach((part) => {
        if (part instanceof Mesh) {
          part.geometry.dispose();
          part.material.dispose();
        }
      });
    },
    [letter],
  );
  useFrame(({ clock }) => {
    if (!active) return;
    const t = clock.elapsedTime;
    letter.model.position.setY(letter.hit.position.y + 0.027 * Math.sin(t * 3));
    const flap = 0.52 * Math.sin(t * 8);
    letter.wings[0].rotation.set(0, flap, -0.16 * Math.cos(t * 8));
    letter.wings[1].rotation.set(0, -flap, 0.16 * Math.cos(t * 8));
  });
  return letter;
}
