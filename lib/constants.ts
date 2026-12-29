export const PLAYER_CONFIG = {
  spawnPosition: [-3.2, 1, 2.1] as [number, number, number],

  walkSpeed: 2.1,
  sprintSpeed: 4.1,

  acceleration: 11,
  deceleration: 16,
  airAcceleration: 5,

  // More natural jump
  jumpVelocity: 3.8,
  gravity: 18,
  fallMultiplier: 1.5,

  // Player dimensions
  capsuleRadius: 0.35,
  capsuleHalfHeight: 0.5,

  cameraHeight: 0.72,

  // Physics
  maxSlopeAngle: Math.PI / 4,
  minSlideAngle: (50 * Math.PI) / 180,
  groundSnapDistance: 0.2,

  // Camera
  headBobAmount: 0.018,
  strideLength: 1.85,

  resetBelow: -2,
};
