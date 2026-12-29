import { PLAYER_CONFIG } from "@/lib/constants";
import { useFrame } from "@react-three/fiber";
import { useImperativeHandle, useLayoutEffect, useRef, type RefObject } from "react";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  LatheGeometry,
  Float32BufferAttribute,
  Mesh,
  Quaternion,
  Vector2,
  Vector3,
} from "three";

export const wandRest = new Vector3(1.39, 0.845, 0.73);
export type Cast = (end: Vector3, impact: () => void) => void;
const tipHeight = 0.317;
const up = new Vector3(0, 1, 0);
const resting = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2);

// Turned profiles in millimetres. Narrow ridges catch the room light along the grip.
function profile(points: number[][]) {
  return points.map(([r, y]) => new Vector2(r / 1000, y / 1000));
}
const shaft = profile([
  [0, -350],
  [16, -348],
  [26, -342],
  [27, -333],
  [26, -325],
  [24, -312],
  ...Array.from({ length: 13 }, (_, i) => [22 + 2 * Math.cos(i * Math.PI), -302 + i * 12]),
  [24, -151],
  [24, -143],
  [23, -136],
  [20, -124],
  [17, -116],
  [16, -94],
  [20, -83],
  [19, -78],
  [16, -70],
  [14, -55],
  [13, 0],
  [11, 102],
  [9, 190],
  [8, 242],
  [10, 255],
  [13, 261],
  [13, 267],
  [9, 274],
  [0, 278],
]);
const brass = profile([
  [0, -339],
  [30, -337],
  [32, -334],
  [32, -329],
  [30, -326],
  [0, -324],
  [0, -317],
  [27, -316],
  [27, -312],
  [0, -311],
  [0, -154],
  [26, -153],
  [28, -149],
  [28, -145],
  [31, -143],
  [32, -140],
  [31, -136],
  [26, -132],
  [24, -124],
  [22, -122],
  [23, -118],
  [19, -115],
  [0, -114],
  [0, -100],
  [18, -99],
  [18, -96],
  [0, -95],
  [0, 250],
  [11, 251],
  [11, 254],
  [0, 255],
  [0, 261],
  [15, 262],
  [16, 266],
  [14, 269],
  [14, 274],
  [16, 283],
  [16, 286],
  [14, 288],
  [0, 288],
]);

// Bake irregular longitudinal grain into the vertices, including the UV seam.
function carveWood(geometry: LatheGeometry) {
  const { position, uv } = geometry.attributes;
  const tint = new Color();
  const colors = new Float32Array(position.count * 3);
  const brown = new Color("#74381d"),
    honey = new Color("#da9253");
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i) * Math.PI * 2;
    const y = position.getY(i);
    const vein = Math.sin(13 * a + 1.6 * Math.sin(3 * a + y * 14) + y * 9);
    const grain =
      0.42 + 0.25 * vein + 0.18 * Math.sin(a * 5 + y * 6) + 0.12 * Math.cos(21 * a - y * 22);
    const value = y < -0.15 ? grain * 0.5 : grain;
    tint.lerpColors(brown, honey, value).toArray(colors, i * 3);
    const radius = 1 + 0.026 * vein;
    position.setXYZ(i, position.getX(i) * radius, y, position.getZ(i) * radius);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
}

const releaseTime = 0.22;
const count = 48;
const sparks = Array.from({ length: count }, (_, i) => {
  const y = 1 - ((i + 0.5) * 2) / count;
  const radius = Math.sqrt(1 - y * y);
  return new Vector3(radius * Math.cos(i * 2.4), y, radius * Math.sin(i * 2.4));
});

type Spell = {
  origin: Vector3;
  end: Vector3;
  bend: Vector3;
  curl: Vector3;
  age: number;
  flight: number;
  impact: (() => void) | null;
};

const segments = 40;
const persistence = 0.21;

// Freeze the curve in world space at release. Both offsets vanish at the target.
function sampleFlight(out: Vector3, shot: Spell, progress: number) {
  const arc = Math.sin(Math.PI * progress);
  return out
    .lerpVectors(shot.origin, shot.end, progress)
    .addScaledVector(shot.bend, arc)
    .addScaledVector(shot.curl, arc * Math.sin(2 * Math.PI * progress));
}

export default function Wand({
  equipped,
  active,
  cast,
}: {
  equipped: boolean;
  active: boolean;
  cast: RefObject<Cast | null>;
}) {
  const wand = useRef<Group>(null);
  const jewel = useRef<Mesh>(null);
  const halo = useRef<Mesh>(null);
  const trail = useRef<Mesh>(null);
  const dust = useRef<InstancedMesh>(null);
  const spell = useRef<Spell | null>(null);
  const motion = useRef({
    matrix: new Matrix4(),
    tangent: new Vector3(),
    side: new Vector3(),
    view: new Vector3(),
    point: new Vector3(),
    axis: new Vector3(),
    rotation: new Quaternion(),
    lastPosition: new Vector3(),
    lastLook: new Vector3(),
    look: new Vector3(),
    lift: 0,
    time: 0,
    phase: 0,
    walk: 0,
    lagX: 0,
    lagY: 0,
  });
  useLayoutEffect(() => {
    const batch = dust.current!;
    const color = new Color();
    for (let i = 0; i < count; i++) {
      batch.setColorAt(i, color.set(i % 3 ? "#82eaff" : "#ca94ff"));
    }
    batch.setColorAt(count, color.set("#92ecff"));
    batch.instanceColor!.needsUpdate = true;
  }, []);
  useImperativeHandle(
    cast,
    () => (end, impact) => {
      if (!equipped || !jewel.current || spell.current?.impact) return;
      const origin = new Vector3();
      spell.current = {
        origin,
        end,
        bend: new Vector3(),
        curl: new Vector3(),
        age: -releaseTime,
        flight: 0,
        impact,
      };
    },
    [equipped],
  );

  useFrame(({ camera, viewport }, delta) => {
    const m = motion.current;
    const { matrix, point, axis, rotation } = m;
    const model = wand.current!;
    const batch = dust.current!;
    const shot = spell.current;
    const dt = active ? Math.min(delta, 0.12) : 0;
    m.time += dt;
    const t = m.time;
    m.lift = MathUtils.clamp(m.lift + dt * (equipped ? 2.2 : -2.2), 0, 1);
    const lift = MathUtils.smootherstep(m.lift, 0, 1);
    if (shot) shot.age += dt;
    if (lift > 0) {
      const width = Math.min(1, viewport.aspect / 0.92);
      // Follow real displacement so walking into a wall stops the stride.
      point.subVectors(camera.position, m.lastPosition);
      const distance = Math.min(Math.hypot(point.x, point.z), dt * PLAYER_CONFIG.sprintSpeed);
      m.phase += (distance * 2 * Math.PI) / PLAYER_CONFIG.strideLength;
      m.walk = MathUtils.damp(
        m.walk,
        Math.min(1.4, distance / Math.max(dt, 0.001) / PLAYER_CONFIG.walkSpeed),
        10,
        dt,
      );
      // Project changes in viewing direction into the wrist's local frame.
      camera.getWorldDirection(m.look);
      point
        .subVectors(m.lastLook, m.look)
        .applyQuaternion(rotation.copy(camera.quaternion).invert());
      m.lagX = MathUtils.clamp(m.lagX * Math.exp(-12 * dt) + point.x * 0.38, -0.09, 0.09);
      m.lagY = MathUtils.clamp(m.lagY * Math.exp(-12 * dt) + point.y * 0.32, -0.08, 0.08);
      const sway = m.walk * Math.sin(m.phase - 0.6);
      const bob = m.walk * Math.cos(2 * m.phase - 0.8);
      const breath = Math.sin(t * 1.85);
      const age = shot?.age ?? 1;
      const flick = MathUtils.smootherstep(age, -0.115, 0);
      const draw = MathUtils.smootherstep(age, -releaseTime, -0.115) * (1 - flick);
      const thrust = flick * (1 - MathUtils.smootherstep(age, 0.025, 0.34));
      const settle = age > 0 ? Math.sin(age * 24) * Math.exp(-age * 11) : 0;
      // Pivot about the grip, with the forearm extending just as the spell leaves.
      model.position
        .set(
          (0.24 + 0.014 * sway + 0.02 * draw - 0.035 * thrust) * width + m.lagX * 0.12,
          -0.24 + 0.005 * breath - 0.009 * bob + 0.025 * draw + 0.02 * thrust,
          -0.37 + 0.045 * draw - 0.065 * thrust,
        )
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      axis
        .set(
          (-0.29 + 0.024 * sway + 0.09 * draw) * width + m.lagX,
          0.34 + 0.011 * breath + 0.018 * bob + m.lagY + 0.33 * draw - 0.18 * settle,
          -0.89,
        )
        .normalize()
        .applyQuaternion(camera.quaternion);
      if (shot && thrust > 0) {
        point.subVectors(shot.end, model.position).normalize();
        if (point.dot(axis) > 0.45) axis.lerp(point, thrust).normalize();
      }
      model.position.addScaledVector(axis, 0.21).lerp(wandRest, 1 - lift);
      model.position.y += 0.19 * Math.sin(Math.PI * lift);
      // Keep the carving aligned with the wrist even while looking straight down.
      axis.applyQuaternion(rotation.copy(camera.quaternion).invert());
      rotation.setFromUnitVectors(up, axis).premultiply(camera.quaternion);
      model.quaternion.copy(resting).slerp(rotation, lift);
    } else {
      model.position.copy(wandRest);
      model.quaternion.copy(resting);
      m.walk = m.lagX = m.lagY = 0;
    }
    m.lastPosition.copy(camera.position);
    camera.getWorldDirection(m.lastLook);
    const charge = shot ? Math.max(0, 1 - Math.abs(shot.age) / releaseTime) : 0;
    halo.current!.scale.setScalar(0.145 + 0.012 * Math.sin(t * 4) + charge * 0.15);
    const ribbon = trail.current!;
    ribbon.visible = false;
    if (!shot || shot.age < 0) {
      // A few motes orbit the tip to make the wand discoverable on the desk.
      jewel.current!.getWorldPosition(point);
      batch.count = 10;
      for (let i = 0; i < batch.count; i++) {
        const a = t * 2 + i * 2.4;
        const size = 0.024 + 0.015 * Math.sin(a * 2);
        matrix
          .makeScale(size, size, size)
          .setPosition(
            point.x + 0.06 * Math.cos(a),
            point.y + 0.05 + 0.08 * Math.sin(i + t),
            point.z + 0.06 * Math.sin(a),
          );
        batch.setMatrixAt(i, matrix);
      }
    } else {
      if (!shot.flight) {
        jewel.current!.getWorldPosition(shot.origin);
        const distance = shot.origin.distanceTo(shot.end);
        shot.flight = 0.14 + distance / 24;
        const arc = Math.min(0.44, distance * 0.125);
        shot.bend.set(-0.73, 0.78, 0).applyQuaternion(camera.quaternion).multiplyScalar(arc);
        shot.curl.set(0.26, 0.32, 0).applyQuaternion(camera.quaternion).multiplyScalar(arc);
      }
      const burst = shot.age - shot.flight;
      if (burst >= 0 && shot.impact) {
        shot.impact();
        shot.impact = null;
      }
      // A camera-facing strip spans only the most recent portion of the path.
      const head = Math.min(1, shot.age / shot.flight);
      const tail = Math.max(0, (shot.age - persistence) / shot.flight);
      if (head > tail) {
        ribbon.visible = true;
        const { position, uv } = ribbon.geometry.attributes;
        const { tangent, side, view } = m;
        for (let i = 0; i <= segments; i++) {
          const progress = MathUtils.lerp(head, tail, i / segments);
          sampleFlight(point, shot, progress);
          sampleFlight(tangent, shot, progress + 0.001).sub(point);
          view.subVectors(camera.position, point);
          side.crossVectors(tangent, view).normalize();
          const energy = Math.max(0, 1 - (shot.age - progress * shot.flight) / persistence);
          const radius = (0.013 + 0.059 * energy) * Math.min(1.9, 0.7 + view.length() * 0.19);
          for (let j = 0; j < 2; j++) {
            const offset = (j ? 1 : -1) * radius;
            const index = i * 2 + j;
            position.setXYZ(
              index,
              point.x + side.x * offset,
              point.y + side.y * offset,
              point.z + side.z * offset,
            );
            uv.setXY(index, j, energy);
          }
        }
        position.needsUpdate = true;
        uv.needsUpdate = true;
      }
      batch.count = count + 1;
      for (let i = 0; i < count; i++) {
        // Stagger ember lifetimes independently of their direction.
        const seed = (i * 0.618034) % 1;
        let size: number;
        if (burst < 0 || i % 3 === 0) {
          const delay = seed * persistence;
          const progress = (shot.age - delay) / shot.flight;
          sampleFlight(point, shot, MathUtils.clamp(progress, 0, 1));
          point.addScaledVector(sparks[i], 0.012 + delay * 0.48);
          point.y -= delay * delay * 0.7;
          size = progress < 0 || progress > 1 ? 0 : 0.041 * (1 - seed);
        } else {
          const life = Math.max(0, 1 - burst / (0.24 + seed * 0.31));
          const distance = (1 - Math.exp(-burst * 4)) * (0.18 + seed * 0.55);
          point.copy(shot.end).addScaledVector(sparks[i], distance);
          point.y += burst * (0.43 - 1.9 * burst);
          size = (0.038 + 0.045 * seed) * life;
        }
        batch.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(point));
      }
      sampleFlight(point, shot, head);
      const flash = burst < 0 ? 0.24 : 0.56 * Math.exp(-burst * 12);
      batch.setMatrixAt(count, matrix.makeScale(flash, flash, flash).setPosition(point));
      if (burst >= 0.55) spell.current = null;
    }
    batch.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <group ref={wand}>
        <mesh>
          <latheGeometry args={[shaft, 48]} onUpdate={carveWood} />
          <meshStandardMaterial vertexColors emissive="#210c05" roughness={0.47} />
        </mesh>
        <mesh>
          <latheGeometry args={[brass, 24]} />
          <meshStandardMaterial
            color="#edb466"
            emissive="#643712"
            metalness={0.48}
            roughness={0.29}
          />
        </mesh>
        <mesh ref={jewel} position-y={tipHeight} scale={[1, 1.72, 1]}>
          <octahedronGeometry args={[0.022]} />
          <mesh ref={halo}>
            <planeGeometry />
            <shaderMaterial
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
              vertexShader={`
                varying vec2 vUv;
                void main() {
                  vUv = uv;
                  vec4 tip = modelViewMatrix * vec4(0., 0., 0., 1.);
                  tip.xy += position.xy * length(modelMatrix[0].xyz);
                  gl_Position = projectionMatrix * tip;
                }`}
              fragmentShader={`
                varying vec2 vUv;
                void main() {
                  float glow = pow(max(0., 1. - length(vUv - .5) * 2.), 2.);
                  gl_FragColor = vec4(.25, .8, 1., glow);
                }`}
            />
          </mesh>
          <meshStandardMaterial color="#bdfcff" emissive="#239bcc" flatShading toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={trail} frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[1, 1, 1, segments]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          side={DoubleSide}
          forceSinglePass
          vertexShader={`
            varying vec2 vUv;
            void main(){
              vUv=uv;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`}
          fragmentShader={`
            varying vec2 vUv;
            void main(){
              float x=vUv.x*2.-1.;
              float heat=vUv.y;
              float core=exp(-x*x*180.);
              float haze=exp(-x*x*5.);
              float thread=x-.32*sin(heat*9.)*(1.-heat);
              vec3 color=mix(vec3(.48,.18,.95),vec3(.05,.72,1.),heat);
              color*=.62*haze+.34*exp(-thread*thread*340.);
              gl_FragColor=vec4(color+core*vec3(.95,1.,1.),heat*heat);
            }`}
        />
      </mesh>
      <instancedMesh
        renderOrder={2}
        ref={dust}
        args={[undefined, undefined, count + 1]}
        frustumCulled={false}
      >
        <planeGeometry />
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          vertexShader={`
            varying vec2 vUv;
            varying vec3 tint;
            void main(){
              vUv=uv;
              tint=instanceColor;
              vec4 center=modelViewMatrix*instanceMatrix[3];
              center.xy+=position.xy*instanceMatrix[0].x;
              gl_Position=projectionMatrix*center;
            }`}
          fragmentShader={`
            varying vec2 vUv;
            varying vec3 tint;
            void main(){
              vec2 p=vUv*2.-1.;
              float r=dot(p,p);
              float core=exp(-r*55.);
              gl_FragColor=vec4(tint+.85*core,core+.66*exp(-r*5.));
            }`}
        />
      </instancedMesh>
    </>
  );
}
