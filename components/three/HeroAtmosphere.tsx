"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Tier } from "@/lib/quality";
import { sceneState } from "@/lib/scene-state";
import { heroPosition } from "./HeroKing";
import { FLOOR_Y } from "./Board";

/**
 * Atmósfera del capítulo I, para que el rey no flote en un negro vacío:
 *  - un tablero infinito trazado en latón que se pierde en la penumbra,
 *    con una onda que parte del rey cada pocos segundos;
 *  - un resplandor cálido en el horizonte, detrás de la pieza;
 *  - un haz de luz cenital sobre el rey, con motas de polvo suspendidas.
 * Se desvanece cuando el rey baja al tablero y el haz vuelve en el final.
 */
const GOLD = new THREE.Color("#d9a85c");
const WARM = new THREE.Color("#5a3818");

export function HeroAtmosphere({ tier }: { tier: Tier }) {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFloor: { value: 0 },
      uBeam: { value: 0 },
      uKing: { value: new THREE.Vector3() },
      uGold: { value: GOLD.clone() },
      uWarm: { value: WARM.clone() },
      uPixel: { value: 1 },
      uReveal: { value: 0 },
    }),
    [],
  );

  const floor = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        vertexShader: /* glsl */ `
          varying vec3 vW;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vW = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime, uFloor, uReveal;
          uniform vec3 uGold, uWarm, uKing;
          varying vec3 vW;
          void main() {
            vec2 p = vW.xz;
            float d = length(p - uKing.xz);
            // Líneas de las casillas (casilla = 1 unidad, alineadas con el tablero real).
            vec2 fw = fwidth(p);
            vec2 g = abs(fract(p - 0.5) - 0.5) / (fw * 1.4);
            float line = 1.0 - min(min(g.x, g.y), 1.0);
            // Lejos las líneas se funden (evita el muaré).
            line *= 1.0 - smoothstep(0.08, 0.35, max(fw.x, fw.y));
            float checker = mod(floor(p.x) + floor(p.y), 2.0);
            // Fuera del tablero real (con su marco), y desvanecido en la distancia.
            // Mientras el tablero no existe (capítulo I) el suelo es continuo: sin
            // ese hueco no hay un borde recto que corte la escena.
            float outside = mix(1.0, smoothstep(4.4, 5.6, max(abs(p.x), abs(p.y))), smoothstep(0.0, 0.25, uReveal));
            float far = smoothstep(30.0, 7.0, d);
            float pool = 0.35 + 0.65 * exp(-d * d / 160.0);
            // Onda que parte del rey cada pocos segundos.
            float r = mod(uTime * 2.4, 34.0);
            float wave = exp(-pow(d - r, 2.0) * 0.35) * smoothstep(34.0, 8.0, r);
            vec3 col = uGold * line * (0.5 + wave * 2.4) + uWarm * checker * 0.22 + uGold * wave * 0.05;
            gl_FragColor = vec4(col * outside * far * pool * uFloor, 1.0);
          }`,
      }),
    [uniforms],
  );

  const glow = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uFloor, uBeam;
          uniform vec3 uGold, uWarm;
          varying vec2 vUv;
          void main() {
            vec2 q = (vUv - vec2(0.5, 0.36)) * vec2(1.6, 3.4);
            float r = length(q);
            float halo = exp(-r * r * 2.6);
            float horizon = exp(-pow((vUv.y - 0.36) * 22.0, 2.0)) * exp(-pow((vUv.x - 0.5) * 2.2, 2.0));
            vec3 col = uWarm * halo * 0.85 + uGold * horizon * 0.2;
            gl_FragColor = vec4(col * max(uFloor, uBeam * 0.6), 1.0);
          }`,
      }),
    [uniforms],
  );

  const beam = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.16, 1.05, 7, 64, 1, true);
    g.translate(0, 3.5, 0);
    const m = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      vertexShader: /* glsl */ `
        varying float vY;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vY = position.y / 7.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uBeam;
        uniform vec3 uGold;
        varying float vY;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          // Bordes suaves: más denso en el centro del cono visto de frente.
          float facing = pow(abs(dot(vN, vV)), 3.0);
          float along = smoothstep(0.0, 0.18, vY) * mix(0.35, 1.0, vY) * smoothstep(1.0, 0.7, vY);
          vec3 col = mix(uGold, vec3(1.0, 0.95, 0.86), 0.55) * facing * along * 0.12 * uBeam;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    return { g, m };
  }, [uniforms]);

  const dust = useMemo(() => {
    const n = tier === "high" ? 520 : 220;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 3.4;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 5;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.8 - 0.4;
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime, uPixel;
        uniform vec3 uKing;
        varying float vA;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.05 + seed * 0.08), 5.0) - 0.4;
          p.x += sin(uTime * 0.21 + seed * 40.0) * 0.18;
          p.z += cos(uTime * 0.17 + seed * 31.0) * 0.14;
          p.xz += uKing.xz;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // Más brillo dentro del haz y titileo lento.
          float axis = exp(-dot(p.xz - uKing.xz, p.xz - uKing.xz) * 0.7);
          float edge = smoothstep(-0.4, 0.4, p.y) * smoothstep(4.6, 3.4, p.y);
          vA = (0.18 + axis * 0.9) * edge * (0.6 + 0.4 * sin(uTime * (0.8 + seed) + seed * 12.0));
          gl_PointSize = (1.2 + seed * 2.6) * uPixel * (5.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uBeam;
        uniform vec3 uGold;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(mix(uGold, vec3(1.0), 0.5) * a * vA * uBeam, 1.0);
        }`,
    });
    return { g, m };
  }, [uniforms, tier]);

  useEffect(
    () => () => {
      floor.dispose();
      glow.dispose();
      beam.g.dispose();
      beam.m.dispose();
      dust.g.dispose();
      dust.m.dispose();
    },
    [floor, glow, beam, dust],
  );

  const beamRef = useRef<THREE.Mesh>(null!);
  const group = useRef<THREE.Group>(null!);

  useFrame(({ clock, gl }) => {
    const s = sceneState;
    if (!s.reducedMotion) uniforms.uTime.value = clock.elapsedTime;
    uniforms.uPixel.value = gl.getPixelRatio();
    const free = 1 - THREE.MathUtils.clamp(s.kingDescend * 1.3, 0, 1);
    const build = THREE.MathUtils.smoothstep(s.kingBuild, 0.15, 0.9);
    uniforms.uFloor.value = s.intro * free * build;
    uniforms.uReveal.value = s.reveal;
    uniforms.uBeam.value = s.intro * Math.max(free * build, s.finale * 0.8);
    uniforms.uKing.value.set(heroPosition.x, 0, heroPosition.z);
    beamRef.current.position.set(heroPosition.x, heroPosition.y - 0.95, heroPosition.z);
    group.current.visible = uniforms.uBeam.value > 0.002 || uniforms.uFloor.value > 0.002;
  });

  return (
    <group ref={group}>
      <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_Y + 0.004} material={floor} renderOrder={1}>
        <planeGeometry args={[80, 80]} />
      </mesh>
      <mesh position={[0, 1.5, -18]} material={glow} renderOrder={0}>
        <planeGeometry args={[80, 40]} />
      </mesh>
      <mesh ref={beamRef} geometry={beam.g} material={beam.m} renderOrder={3} />
      <points geometry={dust.g} material={dust.m} frustumCulled={false} renderOrder={4} />
    </group>
  );
}
