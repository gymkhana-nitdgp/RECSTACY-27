import { useTexture } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { ExtrudeGeometry, SRGBColorSpace } from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";

// The traced contours and original face artwork share a 1599 × 600 canvas.
export default function ChamberLogo() {
  const { paths } = useLoader(SVGLoader, "/models/recstacy.svg");
  const face = useTexture("/images/recstacy.png", (map) => {
    map.colorSpace = SRGBColorSpace;
  });
  const geometry = useMemo(() => {
    const shapes = paths.flatMap((path) => path.toShapes());
    const letters = new ExtrudeGeometry(shapes, {
      depth: 54,
      bevelSize: 2,
      bevelThickness: 5,
      bevelSegments: 1,
      curveSegments: 2,
    });
    const { uv, position } = letters.attributes;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, position.getX(i) / 1599, 1 - position.getY(i) / 600);
    }
    // Batch the separate contours into one face pass and one edge pass.
    const indices: number[][] = [[], []];
    for (const { start, count, materialIndex } of letters.groups) {
      for (let i = start; i < start + count; i++) indices[materialIndex ?? 0].push(i);
    }
    letters.clearGroups();
    letters.setIndex(indices.flat());
    letters.addGroup(0, indices[0].length, 0);
    letters.addGroup(indices[0].length, indices[1].length, 1);
    letters.translate(-799.5, -300, -27);
    letters.rotateX(Math.PI);
    return letters;
  }, [paths]);

  return (
    // Flush with the large rose window inside the gallery.
    <mesh
      geometry={geometry}
      scale={2.56 / 1599}
      position={[7.23, 3.62, 0.015]}
      rotation-y={-Math.PI / 2}
    >
      <meshBasicMaterial
        attach="material-0"
        map={face}
        color={[1.65, 1.65, 1.65]}
        toneMapped={false}
        fog={false}
      />
      <meshStandardMaterial
        attach="material-1"
        color="#b3c7df"
        emissive="#514973"
        metalness={0.35}
        roughness={0.38}
      />
    </mesh>
  );
}
