"use client";

import { looseBook, magicalBook } from "@/lib/archive";
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { RigidBody } from "@react-three/rapier";
import { Group, Mesh } from "three";

function prepareRoom(scene: Group) {
  // Keep the original hierarchy and world transforms for ArchiveTargets.
  scene.updateMatrixWorld(true);
  const room = new Group();
  scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh) || magicalBook.test(mesh.parent?.name ?? "")) return;
    if (looseBook.test(mesh.parent?.name ?? "")) return;
    // The room is fixed. Reuse the asset's geometry and material without
    // recomputing the entire tree of transforms every frame.
    const copy = mesh.clone(false);
    copy.matrixAutoUpdate = false;
    copy.matrix.copy(mesh.matrixWorld);
    room.add(copy);
  });

  return room;
}

export default function Room() {
  const { scene } = useGLTF("/models/room.glb");
  const room = useMemo(() => prepareRoom(scene), [scene]);

  return (
    <RigidBody type="fixed" colliders="trimesh">
      <primitive object={room} />
    </RigidBody>
  );
}

useGLTF.preload("/models/room.glb");
