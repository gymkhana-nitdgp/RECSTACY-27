"use client";

import { useMemo, useRef } from "react";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

export default function MagicDust({ mobile }: { mobile: boolean }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ time: { value: 0 }, scale: { value: 1 } }), []);

  const count = mobile ? 260 : 520;

  const positions = useMemo(() => {
    // Stable distribution across remounts.
    let seed = 451;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const data = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      data[i * 3] = (random() - 0.5) * 12;
      data[i * 3 + 1] = random() * 6;
      data[i * 3 + 2] = (random() - 0.5) * 12;
    }

    return data;
  }, [count]);

  useFrame(({ gl }, dt) => {
    const shader = material.current;
    if (!shader) return;
    shader.uniforms.time.value += Math.min(dt, 0.05);
    shader.uniforms.scale.value = gl.getPixelRatio();
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`
      uniform float time,scale;
      varying vec4 tint;
      void main(){
        float seed=fract(position.x*37.7+position.y*17.35);
        float phase=seed*66.+time*(.27+seed*.43);
        vec3 p=position+vec3(.18*sin(phase),.28*sin(phase*.8),.13*cos(phase));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        float d=max(.1,-eye.z);
        gl_PointSize=scale*clamp((10.+11.*seed)/d,1.,9.);
        float fade=smoothstep(.3,1.2,d)*(1.-smoothstep(4.,10.,d));
        tint=vec4(mix(vec3(.6,.48,1.),vec3(1.,.75,.36),step(.62,seed)),fade*(.37+.29*sin(phase*2.)));
      }`}
        fragmentShader={`
      varying vec4 tint;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.02,.5,d)));
      }`}
      />
    </points>
  );
}
