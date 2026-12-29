"use client";

import { useEffect, useRef } from "react";

import { useFrame, useThree } from "@react-three/fiber";

import {
  interactionGroups,
  RigidBody,
  CapsuleCollider,
  useBeforePhysicsStep,
  useRapier,
} from "@react-three/rapier";

import type { RapierRigidBody, RapierCollider } from "@react-three/rapier";

import * as THREE from "three";

import { useKeyboard } from "@/hooks/useKeyboard";

import type { Stick } from "../ui/MobileControls";
import { PLAYER_CONFIG } from "@/lib/constants";

export default function Player({
  active,
  stick,
  speedMultiplier,
  step,
}: {
  stick: Stick;
  step: (gait: "walking" | "sprint" | null) => void;
  active: boolean;
  speedMultiplier: number;
}) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const colliderRef = useRef<RapierCollider>(null);

  const controllerRef = useRef<ReturnType<typeof world.createCharacterController> | null>(null);

  const horizontalVelocity = useRef(new THREE.Vector3());

  const verticalVelocity = useRef(0);

  const stillSteps = useRef(0);
  const groundedRef = useRef(false);

  const { camera } = useThree();

  const { world } = useRapier();

  const { keys, consumeJump } = useKeyboard(active);

  const direction = useRef(new THREE.Vector3());
  const forward = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());
  const up = useRef(new THREE.Vector3(0, 1, 0));

  const nextStep = useRef(0.12);
  const distanceTravelled = useRef(0);
  const headBob = useRef(0);
  const landingImpact = useRef(0);
  const previousGrounded = useRef(false);

  const target = useRef(new THREE.Vector3());
  const sway = useRef(0);
  const anchor = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!active) {
      horizontalVelocity.current.setScalar(0);
      nextStep.current = 0.12;
    }
  }, [active]);

  // Create Rapier character controller.
  useEffect(() => {
    const controller = world.createCharacterController(0.01);

    // Ground and slope configuration.
    controller.setUp({ x: 0, y: 1, z: 0 });

    controller.setMaxSlopeClimbAngle(PLAYER_CONFIG.maxSlopeAngle);

    controller.setMinSlopeSlideAngle(PLAYER_CONFIG.minSlideAngle);

    // Automatically step over small obstacles.
    controller.enableAutostep(0.35, 0.2, true);

    // Keep the player grounded on descending slopes.
    controller.enableSnapToGround(PLAYER_CONFIG.groundSnapDistance);

    controllerRef.current = controller;

    return () => {
      world.removeCharacterController(controller);

      controllerRef.current = null;
    };
  }, [world]);

  useBeforePhysicsStep(() => {
    if (!active) return;
    const body = bodyRef.current;
    const collider = colliderRef.current;
    const controller = controllerRef.current;

    if (!body || !collider || !controller) return;

    const dt = world.timestep;
    const position = body.translation();
    if (position.y < PLAYER_CONFIG.resetBelow) {
      const [x, y, z] = PLAYER_CONFIG.spawnPosition;
      body.setTranslation({ x, y, z }, true);
      body.setNextKinematicTranslation({ x, y, z });
      horizontalVelocity.current.setScalar(0);
      verticalVelocity.current = 0;
      groundedRef.current = false;
      return;
    }

    // --------------------------------
    // 1. Camera-relative movement
    // --------------------------------

    camera.getWorldDirection(forward.current);

    forward.current.y = 0;

    forward.current.normalize();

    right.current.crossVectors(forward.current, up.current).normalize();

    direction.current.set(0, 0, 0);

    if (keys.current.forward) {
      direction.current.add(forward.current);
    }

    if (keys.current.backward) {
      direction.current.sub(forward.current);
    }

    if (keys.current.right) {
      direction.current.add(right.current);
    }

    if (keys.current.left) {
      direction.current.sub(right.current);
    }

    direction.current
      .addScaledVector(forward.current, stick.forward)
      .addScaledVector(right.current, stick.x);
    if (direction.current.lengthSq() > 1) {
      direction.current.normalize();
    }

    // --------------------------------
    // 2. Smooth acceleration
    // --------------------------------

    const touchJump = stick.consumeJump();
    const jump = consumeJump() || touchJump;
    // Allow Rapier to finish ground snapping and the landing motion before resting.
    const resting =
      groundedRef.current &&
      !jump &&
      !direction.current.lengthSq() &&
      horizontalVelocity.current.lengthSq() < 0.0001;
    if (!resting) stillSteps.current = 0;
    else if (stillSteps.current < 30) stillSteps.current++;
    else {
      horizontalVelocity.current.setScalar(0);
      headBob.current = sway.current = landingImpact.current = 0;
      return;
    }
    // Movement speed
    const targetSpeed = keys.current.sprint ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed;

    const targetVelocity = target.current
      .copy(direction.current)
      .multiplyScalar(targetSpeed * speedMultiplier);

    // Less control while airborne
    const acceleration = groundedRef.current
      ? direction.current.lengthSq() > 0
        ? PLAYER_CONFIG.acceleration
        : PLAYER_CONFIG.deceleration
      : PLAYER_CONFIG.airAcceleration;

    const blend = 1 - Math.exp(-acceleration * dt);

    horizontalVelocity.current.lerp(targetVelocity, blend);

    // Jump
    if (jump && groundedRef.current) {
      verticalVelocity.current = PLAYER_CONFIG.jumpVelocity;

      groundedRef.current = false;
    }

    // Gravity
    const gravityMultiplier = verticalVelocity.current < 0 ? PLAYER_CONFIG.fallMultiplier : 1;

    verticalVelocity.current -= PLAYER_CONFIG.gravity * gravityMultiplier * dt;

    // Ground handling
    if (groundedRef.current && verticalVelocity.current < 0) {
      verticalVelocity.current = -1.5;
    }

    // --------------------------------
    // 4. Calculate desired movement
    // --------------------------------

    const desiredMovement = {
      x: horizontalVelocity.current.x * dt,
      y: verticalVelocity.current * dt,
      z: horizontalVelocity.current.z * dt,
    };

    // --------------------------------
    // 5. Rapier collision resolution
    // --------------------------------

    controller.computeColliderMovement(collider, desiredMovement);

    const correctedMovement = controller.computedMovement();

    // --------------------------------
    // 6. Update kinematic body
    // --------------------------------

    body.setNextKinematicTranslation({
      x: position.x + correctedMovement.x,
      y: position.y + correctedMovement.y,
      z: position.z + correctedMovement.z,
    });

    // --------------------------------
    // 7. Ground detection
    // --------------------------------

    if (verticalVelocity.current > 0 && correctedMovement.y < desiredMovement.y - 0.001) {
      verticalVelocity.current = 0;
    }
    const grounded = controller.computedGrounded();

    groundedRef.current = grounded;

    if (grounded && verticalVelocity.current < 0) {
      verticalVelocity.current = -2;
    }

    // Detect landing
    const horizontalDistance = Math.sqrt(correctedMovement.x ** 2 + correctedMovement.z ** 2);

    const isMoving = horizontalDistance > 0.001;

    if (grounded && isMoving) {
      distanceTravelled.current += horizontalDistance;
    }

    if (!grounded || !isMoving || !direction.current.lengthSq()) {
      if (nextStep.current !== 0.12) step(null);
      nextStep.current = 0.12;
    } else {
      nextStep.current -= horizontalDistance;
      if (nextStep.current <= 0) {
        step(keys.current.sprint ? "sprint" : "walking");
        nextStep.current = PLAYER_CONFIG.strideLength * (keys.current.sprint ? 0.59 : 0.5);
      }
    }
    const phase = (distanceTravelled.current * Math.PI * 2) / PLAYER_CONFIG.strideLength;
    const weight = grounded ? Math.min(1, horizontalDistance / dt / PLAYER_CONFIG.walkSpeed) : 0;
    const targetBob = Math.sin(phase * 2) * PLAYER_CONFIG.headBobAmount * weight;
    sway.current = THREE.MathUtils.damp(sway.current, Math.sin(phase) * 0.012 * weight, 10, dt);
    headBob.current = THREE.MathUtils.damp(headBob.current, targetBob, 12, dt);

    // Landing detection
    if (!previousGrounded.current && grounded) {
      landingImpact.current = -0.045;
    }

    previousGrounded.current = grounded;

    landingImpact.current = THREE.MathUtils.damp(landingImpact.current, 0, 9, dt);
  });

  // Follow Rapier's interpolated transform between fixed simulation steps.
  useFrame(() => {
    if (!anchor.current) return;
    anchor.current.getWorldPosition(camera.position);
    camera.position.addScaledVector(
      up.current,
      PLAYER_CONFIG.cameraHeight + headBob.current + landingImpact.current,
    );
    camera.position.addScaledVector(right.current, sway.current);
  });

  return (
    <RigidBody
      ref={bodyRef}
      type="kinematicPosition"
      position={PLAYER_CONFIG.spawnPosition}
      colliders={false}
      enabledRotations={[false, false, false]}
      canSleep={false}
    >
      <group ref={anchor} />
      <CapsuleCollider
        ref={colliderRef}
        collisionGroups={interactionGroups(1, [0])}
        args={[PLAYER_CONFIG.capsuleHalfHeight, PLAYER_CONFIG.capsuleRadius]}
      />
    </RigidBody>
  );
}
