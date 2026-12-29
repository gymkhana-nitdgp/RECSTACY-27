"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { InstancedMesh, Matrix4, PointLight, ShaderMaterial } from "three";

// Top centres sampled in world space from room.glb, candles first.
const fixtures = [
  [1.88, 1.03, -0.95],
  [6.81, 2.18, 0.95],
  [-0.02, 3.62, -4.33],
  [-3.4, 5, -3.56],
  [0.73, 5, -4.87],
  [2.37, 5, -4.32],
  [4.41, 5, -2.2],
  [2.31, 5, 4.38],
  [0.73, 5, 4.89],
  [4.41, 5, 2.23],
] as const;

const vertex = `
 varying vec2 vUv;
 varying float seed;
 void main(){
 vUv=uv;
 seed=float(gl_InstanceID)*13.13;
 vec4 p=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
 p.xy+=(position.xy+vec2(0.,.14))*2.*instanceMatrix[0].x;
 gl_Position=projectionMatrix*p;
 }
`;
const fragment = `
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
export default function CandleFlame() {
  const batch = useRef<InstancedMesh>(null);
  const lights = useRef<(PointLight | null)[]>([]);
  const shader = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ time: { value: 0 } }), []);
  useLayoutEffect(() => {
    const mesh = batch.current!;
    fixtures.forEach(([x, y, z], i) => {
      const size = i < 3 ? 0.26 : 0.68;
      mesh.setMatrixAt(i, new Matrix4().makeScale(size, size, size).setPosition(x, y, z));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);
  useFrame((_, dt) => {
    const t = (shader.current!.uniforms.time.value += Math.min(0.05, dt));
    lights.current.forEach((l, i) => {
      if (l)
        l.intensity =
          (i === 0 ? 1.1 : 4.1) *
          (1 + 0.075 * Math.sin(9 * t + i) + 0.05 * Math.sin(14 * t + 3 * i));
    });
  });
  return (
    <>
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
      {[0, 3, 9].map((idx, i) => {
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
