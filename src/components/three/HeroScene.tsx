import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { useTheme } from '../../theme/ThemeProvider';

/*
 * A quiet night sky behind the hero: a few hundred small stars spread over the whole background,
 * each twinkling on its own rhythm, the brightest ones with a tiny cross-shaped sparkle. Three depth
 * layers drift a little against the mouse (parallax) and now and then a shooting star crosses.
 * Everything is drawn in screen space by two tiny shaders (no lights, textures or post-processing),
 * so it stays cheap enough to sit behind the hero without hurting interaction latency.
 */

const STARS = 520;

const starVertex = /* glsl */ `
  attribute float aSeed;
  attribute float aSize;
  attribute float aDepth;
  attribute float aTone;
  uniform float uTime;
  uniform float uDpr;
  uniform vec2 uPointer;
  varying float vTwinkle;
  varying float vSpark;
  varying float vTone;
  void main() {
    vec2 pos = position.xy + uPointer * (0.012 + aDepth * 0.05);
    pos.y += sin(uTime * 0.15 + aSeed * 40.0) * 0.004 * aDepth;
    float speed = 0.7 + fract(aSeed * 7.0) * 1.8;
    float wave = 0.5 + 0.5 * sin(uTime * speed + aSeed * 60.0);
    vTwinkle = 0.4 + 0.6 * wave;
    vSpark = step(7.5, aSize);
    vTone = aTone;
    gl_PointSize = aSize * 1.7 * uDpr * (0.85 + 0.3 * wave);
    gl_Position = vec4(pos, 0.0, 1.0);
  }
`;

const starFragment = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uStrength;
  varying float vTwinkle;
  varying float vSpark;
  varying float vTone;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float core = exp(-dot(p, p) * mix(75.0, 260.0, vSpark));
    float arms = exp(-abs(p.x) * 110.0) * exp(-abs(p.y) * 6.0) + exp(-abs(p.y) * 110.0) * exp(-abs(p.x) * 6.0);
    float a = clamp(core + arms * vSpark, 0.0, 1.0) * vTwinkle * uStrength;
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(uColorA, uColorB, vTone), a);
  }
`;

const streakVertex = /* glsl */ `
  uniform vec2 uCenter;
  uniform float uAngle;
  uniform float uLength;
  uniform float uAspect;
  varying vec2 vUv;
  void main() {
    vUv = position.xy + 0.5;
    vec2 dir = vec2(cos(uAngle), sin(uAngle));
    vec2 perp = vec2(-dir.y, dir.x);
    vec2 offset = dir * position.x * uLength + perp * position.y * 0.012;
    offset.x /= uAspect;
    gl_Position = vec4(uCenter + offset, 0.0, 1.0);
  }
`;

const streakFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float along = pow(vUv.x, 3.0);
    float across = 1.0 - abs(vUv.y - 0.5) * 2.0;
    float head = smoothstep(0.96, 1.0, vUv.x) * 0.0 + exp(-pow((1.0 - vUv.x) * 18.0, 2.0)) * 0.9;
    float a = (along * 0.75 + head) * across * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

/** A deterministic scatter, so server/client and every reload draw the same sky. */
function makeSky() {
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const position = new Float32Array(STARS * 3);
  const aSeed = new Float32Array(STARS);
  const aSize = new Float32Array(STARS);
  const aDepth = new Float32Array(STARS);
  const aTone = new Float32Array(STARS);
  for (let i = 0; i < STARS; i++) {
    const roll = rand();
    const depth = roll < 0.55 ? 0.2 : roll < 0.87 ? 0.6 : 1; // far, middle, near
    position.set([rand() * 2.1 - 1.05, rand() * 2.1 - 1.05, 0], i * 3);
    aSeed[i] = rand();
    aDepth[i] = depth;
    aSize[i] = depth === 1 ? 4.2 + rand() * 2 : depth === 0.6 ? 3 + rand() * 1.6 : 1.8 + rand() * 1.4;
    if (depth === 1 && rand() < 0.5) aSize[i] = 8 + rand() * 4; // a few bright ones with a sparkle
    aTone[i] = rand() < 0.22 ? 1 : 0;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geometry.setAttribute('aDepth', new THREE.BufferAttribute(aDepth, 1));
  geometry.setAttribute('aTone', new THREE.BufferAttribute(aTone, 1));
  return geometry;
}

function Sky({ dark }: { dark: boolean }) {
  const geometry = useMemo(makeSky, []);
  const stars = useRef<THREE.ShaderMaterial>(null);
  const streak = useRef<THREE.ShaderMaterial>(null);
  const shooting = useRef({ active: false, start: 0, next: 3, angle: 0, from: new THREE.Vector2(), to: new THREE.Vector2() });
  const pointer = useMemo(() => new THREE.Vector2(), []);

  const starUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uPointer: { value: new THREE.Vector2() },
      uColorA: { value: new THREE.Color() },
      uColorB: { value: new THREE.Color() },
      uStrength: { value: 1 },
    }),
    [],
  );
  const streakUniforms = useMemo(
    () => ({
      uCenter: { value: new THREE.Vector2() },
      uAngle: { value: 0 },
      uLength: { value: 0.5 },
      uAspect: { value: 1 },
      uColor: { value: new THREE.Color() },
      uOpacity: { value: 0 },
    }),
    [],
  );

  // Indigo stars on the light page, pale ones on the dark page; a touch of cyan in both.
  useEffect(() => {
    starUniforms.uColorA.value.set(dark ? '#c7d2fe' : '#4f46e5');
    starUniforms.uColorB.value.set(dark ? '#a5f3fc' : '#0891b2');
    starUniforms.uStrength.value = dark ? 1 : 1.1;
    streakUniforms.uColor.value.set(dark ? '#c7d2fe' : '#4f46e5');
  }, [dark, starUniforms, streakUniforms]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    pointer.x += (state.pointer.x - pointer.x) * (1 - Math.exp(-delta * 2.5));
    pointer.y += (state.pointer.y - pointer.y) * (1 - Math.exp(-delta * 2.5));
    starUniforms.uTime.value = t;
    starUniforms.uDpr.value = state.gl.getPixelRatio();
    starUniforms.uPointer.value.set(-pointer.x, -pointer.y);

    // A shooting star every so often, from the upper right toward the lower left.
    const sky = shooting.current;
    const aspect = state.size.width / state.size.height;
    streakUniforms.uAspect.value = aspect;
    if (!sky.active && t > sky.next) {
      sky.active = true;
      sky.start = t;
      sky.from.set(0.2 + Math.random() * 0.9, 0.35 + Math.random() * 0.65);
      sky.to.set(sky.from.x - 0.7 - Math.random() * 0.4, sky.from.y - 0.35 - Math.random() * 0.25);
      sky.angle = Math.atan2((sky.to.y - sky.from.y), (sky.to.x - sky.from.x) * aspect);
    }
    if (sky.active) {
      const p = (t - sky.start) / 1.2;
      if (p >= 1) {
        sky.active = false;
        sky.next = t + 6 + Math.random() * 7;
        streakUniforms.uOpacity.value = 0;
      } else {
        streakUniforms.uCenter.value.lerpVectors(sky.from, sky.to, p);
        streakUniforms.uAngle.value = sky.angle + Math.PI; // the bright end leads
        streakUniforms.uOpacity.value = Math.sin(p * Math.PI) * (dark ? 0.9 : 0.7);
      }
    }
  });

  return (
    <>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial ref={stars} uniforms={starUniforms} vertexShader={starVertex} fragmentShader={starFragment} transparent depthWrite={false} />
      </points>
      <mesh frustumCulled={false}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial ref={streak} uniforms={streakUniforms} vertexShader={streakVertex} fragmentShader={streakFragment} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

interface HeroSceneProps {
  /** Element that receives pointer events (the hero), so content can sit above the canvas. */
  eventSource: RefObject<HTMLElement | null>;
  onUnsupported: () => void;
}

export default function HeroScene({ eventSource, onUnsupported }: HeroSceneProps) {
  // The 3D tree is a separate React root, so the theme is read here and handed down as a prop.
  const dark = useTheme().theme === 'dark';
  const wrapper = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [dpr, setDpr] = useState(1.5);
  const [ready, setReady] = useState(false);

  // Stop rendering entirely while the hero is scrolled out of view.
  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '100px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={wrapper}
      aria-hidden="true"
      className="absolute inset-0 transition-opacity duration-1000"
      style={{
        opacity: ready ? 1 : 0,
        maskImage: 'linear-gradient(to bottom, black 0%, black 70%, transparent 100%)',
        WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 70%, transparent 100%)',
      }}
    >
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={dpr}
        gl={{ antialias: false, alpha: true, powerPreference: 'default' }}
        eventSource={eventSource as RefObject<HTMLElement>}
        eventPrefix="client"
        onCreated={() => setReady(true)}
      >
        <PerformanceMonitor
          onIncline={() => setDpr(Math.min(2, window.devicePixelRatio))}
          onDecline={() => setDpr(1)}
          flipflops={3}
          onFallback={onUnsupported}
        >
          <Sky dark={dark} />
        </PerformanceMonitor>
      </Canvas>
    </div>
  );
}
