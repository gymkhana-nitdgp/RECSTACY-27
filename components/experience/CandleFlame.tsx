"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CylinderCollider, RigidBody } from "@react-three/rapier";
import { InstancedMesh, Matrix4, PointLight, ShaderMaterial } from "three";

// World-space wick positions. The first three candles are part of room.glb.
export const tabletop = 0.83;
const sideCandles = [
  [-4.54, 1.15, 0.19],
  [-4.33, 1.06, -0.04],
  [-4.62, 1.24, -0.21],
] as const;
export const candles = [
  [1.88, 1.03, -0.95],
  [6.81, 2.18, 0.95],
  [-0.02, 3.62, -4.33],
  ...sideCandles,
] as const;
const fixtures = [
  ...candles,
  [-3.4, 5, -3.56],
  [0.73, 5, -4.87],
  [2.37, 5, -4.32],
  [4.41, 5, -2.2],
  [2.31, 5, 4.38],
  [0.73, 5, 4.89],
  [4.41, 5, 2.23],
] as const;

const vertex = `
 uniform float time;
 uniform float snuffed[${fixtures.length}];
 varying float age;
 varying vec2 vUv;
 varying float seed;
 void main(){
 vUv=uv;
 float start=snuffed[gl_InstanceID];
 age=start<0.?-1.:time-start;
 seed=float(gl_InstanceID)*13.13;
 vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
 p.xy+=(position.xy+vec2(0.,.14))*2.*instanceMatrix[0].x;
 if(age>1.2) { gl_Position=vec4(2.,2.,2.,1.); return; }
 gl_Position=projectionMatrix*p;
 }
`;
const fragment = `
 varying float age;
 uniform float time;
 varying vec2 vUv;
 varying float seed;
 float hash(float p){return fract(sin(p*34.17)*493.5);}
 float noise(float x){
 float f=fract(x);
 return mix(hash(floor(x)),hash(floor(x)+1.),f*f*(3.-2.*f))-.5;
 }
 void main(){
 float t=time*7.+seed;
 vec2 p=(vUv-vec2(.5,.36))*4.;
 if(age>=0.){
   float y=p.y-age*1.45;
   float x=p.x-age*.38-.14*sin(6.*p.y-5.*age);
   float smoke=exp(-x*x/(.006+.06*age)-y*y*3.)*smoothstep(0.,.12,p.y);
   gl_FragColor=vec4(.84,.79,.94,smoke*.55*(1.-smoothstep(.2,1.2,age)));
   return;
 }
 float y=p.y*(1.23+.27*noise(t));
 float x=p.x-y*(.17*noise(t*.64)+.115*noise(t-3.*y));
 float r=length(vec2(x*(4.6+5.*y), (y-.36)*1.65));
 float fire=(1.-smoothstep(.62,1.,r))*smoothstep(-.08,.1,y);
 float core=1.-smoothstep(.15,.69,r+.22*y);
 vec3 c=mix(vec3(.92,.19,.015),vec3(1.,.64,.08),1.-smoothstep(.36,1.,r));
 c=mix(c,vec3(1.,1.,.87),core);
 float d=length(p-vec2(0.,.28));
 float glow=(exp(-3.2*d)*.56+exp(-1.6*d)*.24)*(1.+.16*noise(t))*(1.-smoothstep(1.,1.68,d));
 gl_FragColor=vec4(mix(vec3(1.,.36,.045),c,fire),max(fire,glow));
 }
`;
function SideCandles() {
  return (
    <RigidBody type="fixed" colliders={false}>
      {sideCandles.map(([x, y, z]) => {
        const h = y - tabletop;
        return (
          <group key={x} position={[x, tabletop, z]}>
            <CylinderCollider args={[h / 2, 0.052]} position-y={h / 2} />
            <mesh position-y={0.015}>
              <cylinderGeometry args={[0.095, 0.073, 0.03, 20]} />
              <meshStandardMaterial color="#cca456" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position-y={h / 2}>
              <cylinderGeometry args={[0.048, 0.058, h - 0.034, 20]} />
              <meshStandardMaterial color="#ffdfb0" roughness={0.82} />
            </mesh>
            <mesh position-y={h - 0.006}>
              <cylinderGeometry args={[0.004, 0.006, 0.028, 6]} />
              <meshBasicMaterial color="#28161b" />
            </mesh>
          </group>
        );
      })}
    </RigidBody>
  );
}

export default function CandleFlame({ out }: { out: ReadonlySet<number> }) {
  const batch = useRef<InstancedMesh>(null);
  const lights = useRef<(PointLight | null)[]>([]);
  const sideLight = useRef<PointLight>(null);
  const shader = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      time: { value: 0 },
      snuffed: { value: new Float32Array(fixtures.length).fill(-1) },
    }),
    [],
  );
  useLayoutEffect(() => {
    const { snuffed, time } = shader.current!.uniforms;
    candles.forEach((_, i) => {
      if (!out.has(i)) snuffed.value[i] = -1;
      else if (snuffed.value[i] < 0) snuffed.value[i] = time.value;
    });
  }, [out]);
  useLayoutEffect(() => {
    const mesh = batch.current!;
    fixtures.forEach(([x, y, z], i) => {
      const size = i < candles.length ? 0.26 : 0.68;
      mesh.setMatrixAt(i, new Matrix4().makeScale(size, size, size).setPosition(x, y, z));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);
  const burning = sideCandles.filter((_, i) => !out.has(i + 3)).length;
  useFrame((_, dt) => {
    const t = (shader.current!.uniforms.time.value += Math.min(0.05, dt));
    sideLight.current!.intensity = burning * (0.63 + 0.045 * Math.sin(11 * t));
    lights.current.forEach((l, i) => {
      if (l)
        l.intensity =
          (i === 0 ? (out.has(0) ? 0 : 1.1) : 4.1) *
          (1 + 0.075 * Math.sin(9 * t + i) + 0.05 * Math.sin(14 * t + 3 * i));
    });
  });
  return (
    <>
      <SideCandles />
      <pointLight ref={sideLight} position={[-4.46, 1.34, -0.02]} color="#ffad60" distance={2.6} />
      <instancedMesh ref={batch} args={[undefined, undefined, fixtures.length]}>
        <planeGeometry />
        <shaderMaterial
          transparent
          depthWrite={false}
          toneMapped={false}
          ref={shader}
          uniforms={uniforms}
          vertexShader={vertex}
          fragmentShader={fragment}
        />
      </instancedMesh>
      {[0, candles.length, fixtures.length - 1].map((idx, i) => {
        const [x, y, z] = fixtures[idx];
        return (
          <pointLight
            key={idx}
            ref={(l) => {
              lights.current[i] = l;
            }}
            position={[x * (i ? 0.944 : 1), y + 0.12, z * (i ? 0.944 : 1)]}
            color="#ffab57"
            distance={i ? 4 : 2.4}
          />
        );
      })}
    </>
  );
}
