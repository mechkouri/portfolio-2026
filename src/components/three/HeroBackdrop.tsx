import { lazy, Suspense, useEffect, useMemo, useState, type RefObject } from 'react';
import { useDeviceCapabilities } from '../../hooks/useDeviceCapabilities';
import { SceneErrorBoundary } from './SceneErrorBoundary';

const HeroScene = lazy(() => import('./HeroScene'));

/** A four-point star with concave sides. */
const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`;

/** Small stars spread over the whole backdrop (same sky on every load). */
function useStarField(count: number) {
  return useMemo(() => {
    let seed = 5;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: count }, (_, i) => ({
      x: Math.round(rand() * 1200),
      y: Math.round(rand() * 420),
      r: i % 9 === 0 ? 7 + rand() * 4 : 1 + rand() * 1.8,
      sparkle: i % 9 === 0,
      tone: rand() < 0.2 ? '#0891b2' : '#4f46e5',
      delay: rand() * 4,
      duration: 2.4 + rand() * 2.6,
    }));
  }, [count]);
}

/** Static (gently twinkling) SVG sky for mobile, reduced motion and weak GPUs. */
function SkyFallback() {
  const stars = useStarField(110);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full opacity-70"
      style={{ maskImage: 'linear-gradient(to bottom, black 0%, black 70%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 70%, transparent 100%)' }}
    >
      {stars.map((s, i) =>
        s.sparkle ? (
          <path key={i} d={star(s.x, s.y, s.r)} fill={s.tone} className="star-twinkle" style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` }} />
        ) : (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.tone} className="star-twinkle" style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` }} />
        ),
      )}
    </svg>
  );
}

/**
 * Chooses between the WebGL scene and the static fallback. The 3D bundle is only
 * requested once the browser is idle, so it never competes with the LCP.
 */
export function HeroBackdrop({ eventSource }: { eventSource: RefObject<HTMLElement | null> }) {
  const { allow3D } = useDeviceCapabilities();
  const [idle, setIdle] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!allow3D) return;
    const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1200));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = ric(() => setIdle(true), { timeout: 2500 });
    return () => cancel(id);
  }, [allow3D]);

  if (!allow3D || failed || !idle) return <SkyFallback />;

  return (
    <SceneErrorBoundary fallback={<SkyFallback />}>
      <Suspense fallback={<SkyFallback />}>
        <HeroScene eventSource={eventSource} onUnsupported={() => setFailed(true)} />
      </Suspense>
    </SceneErrorBoundary>
  );
}
