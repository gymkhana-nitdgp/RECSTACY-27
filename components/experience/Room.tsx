"use client";

import { useGLTF } from "@react-three/drei";
import { RigidBody } from "@react-three/rapier";

export default function Room() {
  const { scene } = useGLTF("/models/room.glb");

  return (
    <RigidBody type="fixed" colliders="trimesh">
      <primitive object={scene} />
    </RigidBody>
  );
}

useGLTF.preload("/models/room.glb");
