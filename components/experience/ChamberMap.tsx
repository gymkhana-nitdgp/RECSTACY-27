import { coverSeal, emblemSrc } from "@/lib/branding";
import { useLoader } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  CanvasTexture,
  DoubleSide,
  ImageLoader,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from "three";

// A continuous strip folds back under both halves of the illustrated cover.
export function useChamberMap() {
  const [paper, cover, logo, emblem] = useLoader(ImageLoader, [
    "/images/atlas-paper.webp",
    "/images/atlas-cover.svg",
    "/models/recstacy.svg",
    emblemSrc,
  ]);
  const map = useMemo(() => {
    // Print the same cover layers used by the unfolding panels.
    const canvas = document.createElement("canvas");
    canvas.width = 666;
    canvas.height = 1520;
    const ink = canvas.getContext("2d")!;
    ink.scale(2, 2);
    ink.drawImage(paper, 0, 0, 333, 760);
    ink.globalCompositeOperation = "multiply";
    ink.drawImage(cover, 0, 0, 333, 760);
    ink.globalAlpha = 0.84;
    ink.drawImage(logo, 40, 203, 253, 95);
    const { cx, cy, r } = coverSeal;
    ink.globalCompositeOperation = "source-over";
    ink.globalAlpha = 1;
    ink.beginPath();
    ink.arc(cx, cy, r, 0, Math.PI * 2);
    ink.clip();
    ink.drawImage(emblem, cx - r, cy - r, 2 * r, 2 * r);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    // Cross-section from the left flap's free edge to the right one.
    // Each pair is [distance across the desk, height above the desk].
    const folds = [
      [-0.003, 0.048],
      [-0.095, 0.058],
      [-0.19, 0.041],
      [-0.188, 0.032],
      [-0.012, 0.026],
      [-0.014, 0.016],
      [-0.193, 0.009],
      [-0.19, 0],
      [0.19, 0],
      [0.193, 0.009],
      [0.014, 0.016],
      [0.012, 0.026],
      [0.188, 0.032],
      [0.19, 0.041],
      [0.095, 0.058],
      [0.003, 0.048],
    ];
    const geometry = new PlaneGeometry(1, 0.82, folds.length - 1, 28);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, height] = folds[i % folds.length];
      position.setX(i, x);
      // Curl the free edges and leave the lower folds resting on the desk.
      const along = position.getY(i) / 0.41;
      const curl = (0.013 + x * 0.042) * Math.pow(along, 8);
      const ripple = 0.003 * Math.sin(7 * along + x * 14);
      position.setZ(i, height + curl + ripple);
      uv.setX(i, 0.5 + x / 0.386);
    }
    geometry.computeVertexNormals();
    const material = new MeshStandardMaterial({
      map: texture,
      side: DoubleSide,
      toneMapped: false,
      color: "#fff4dc",
      roughness: 0.94,
      alphaTest: 0.45,
      emissiveMap: texture,
      emissive: "#c69865",
    });
    const mesh = new Mesh(geometry, material);
    mesh.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, "YXZ");
    mesh.position.set(1.37, 0.812, 0.1);
    mesh.updateMatrixWorld();
    return mesh;
  }, [paper, cover, logo, emblem]);
  useEffect(
    () => () => {
      map.geometry.dispose();
      map.material.map?.dispose();
      map.material.dispose();
    },
    [map],
  );
  return map;
}
