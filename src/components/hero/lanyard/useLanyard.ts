// Physics for the hanging badge. Two coupled pendulums (the strap, then the card hanging from its clip)
// plus a spring for the flip around the vertical axis. Everything runs in one requestAnimationFrame loop that
// writes straight to motion values, so a swinging badge never re-renders React.
//
// Sign convention: a positive angle means "towards the right". CSS rotation is the opposite way round,
// so the rotations written to the motion values are already negated.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useMotionValue } from 'motion/react';

const STEP = 1 / 120;
const RAD = Math.PI / 180;
const STRAP_GRAVITY = 24;
const CARD_GRAVITY = 34;
const COUPLING = 46;
const STRAP_DAMPING = 1.0;
const CARD_DAMPING = 1.6;
const FLIP_STIFFNESS = 70;
const FLIP_DAMPING = 8;
const MAX_ANGLE = 62;
const MAX_SPIN = 1100;
// The strap is elastic: it stretches when pulled or when the badge swings hard, then recoils with a bounce.
const STRETCH_SPRING = 60;
const STRETCH_DAMPING = 2.4;
const STRETCH_PULL = 0.9;
const MAX_STRETCH = 1.1;
const MAX_SQUASH = 0.14;
const TAP_MS = 350;
const MOVE_THRESHOLD = 6;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface Pointer {
  id: number;
  startX: number;
  startY: number;
  startAt: number;
  lastX: number;
  lastAt: number;
  /** Where the badge hung relative to the hand when it was picked up, so nothing jumps. */
  offset: number;
  /** Distance from the mount to the hand when the badge was picked up. */
  reach: number;
  moved: boolean;
}

export function useLanyard(still: boolean) {
  const frame = useRef<HTMLDivElement>(null);
  const strap = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [touched, setTouched] = useState(false);

  // Motion values the component renders from.
  const strapRotate = useMotionValue(0);
  const cardRotate = useMotionValue(0);
  const cardX = useMotionValue(0);
  const cardY = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const rotateX = useMotionValue(0);
  const sheen = useMotionValue(50);
  const parallax = useMotionValue(0);
  const stretchY = useMotionValue(1);
  const stretchX = useMotionValue(1);

  const state = useRef({ a: 0, av: 0, b: 0, bv: 0, r: 0, rv: 0, yaw: 0, yawv: 0, target: 0, dragging: false, time: 0 });
  const length = useRef(120);
  const pointer = useRef<Pointer | null>(null);

  const render = useCallback(() => {
    const s = state.current;
    const a = s.a * RAD;
    const stretched = length.current + s.r;
    strapRotate.set(-s.a);
    cardRotate.set(-s.b);
    cardX.set(stretched * Math.sin(a));
    cardY.set(stretched * Math.cos(a) - length.current);
    // The band gets longer and thinner as it stretches, like real elastic.
    const along = stretched / length.current;
    stretchY.set(along);
    stretchX.set(1 / Math.sqrt(Math.max(0.5, along)));
    rotateY.set(s.yaw);
    rotateX.set(clamp(s.bv * 0.07, -12, 12));
    const turn = Math.sin(s.yaw * RAD);
    sheen.set(50 + turn * 90);
    parallax.set(turn * 10);
  }, [strapRotate, cardRotate, cardX, cardY, rotateY, rotateX, sheen, parallax, stretchY, stretchX]);

  const updateSide = useCallback(() => {
    setSide(Math.abs(Math.round(state.current.target / 180)) % 2 === 1 ? 'back' : 'front');
  }, []);

  /** The animation loop: runs only while the badge is on screen and the tab is visible. */
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => {
      length.current = strap.current?.offsetHeight ?? length.current;
      render();
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    if (still) return () => resize.disconnect();

    let raf = 0;
    let last = 0;
    let acc = 0;
    let visible = false;
    let kicked = false;

    const step = (dt: number) => {
      const s = state.current;
      s.time += dt;
      // A faint, slow draught keeps the badge alive when nobody touches it.
      const wind = 40 * Math.sin(s.time * 0.8) + 18 * Math.sin(s.time * 1.9 + 1);
      if (!s.dragging) {
        s.av += (-STRAP_GRAVITY * s.a - STRAP_DAMPING * s.av + 0.5 * COUPLING * (s.b - s.a) + wind) * dt;
        s.a = clamp(s.a + s.av * dt, -MAX_ANGLE, MAX_ANGLE);
        s.yawv += (-FLIP_STIFFNESS * (s.yaw - s.target) - FLIP_DAMPING * s.yawv) * dt;
        s.yaw += s.yawv * dt;
        // Spring back to rest length; a fast swing pulls the strap longer (centripetal force).
        const swing = s.av * RAD;
        s.rv += (-STRETCH_SPRING * s.r - STRETCH_DAMPING * s.rv + swing * swing * length.current * 0.5) * dt;
        s.r = clamp(s.r + s.rv * dt, -MAX_SQUASH * length.current, MAX_STRETCH * length.current);
      }
      s.bv += (-CARD_GRAVITY * s.b - CARD_DAMPING * s.bv - COUPLING * (s.b - s.a)) * dt;
      s.b += s.bv * dt;
    };

    const tick = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      acc += Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      while (acc >= STEP) {
        step(STEP);
        acc -= STEP;
      }
      render();
      raf = requestAnimationFrame(tick);
    };
    const run = () => {
      if (raf || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !kicked) {
        // A first push when the page loads: the badge swings in.
        kicked = true;
        state.current.av = -120;
        state.current.yawv = 0;
        state.current.r = length.current * 0.55; // drops in on the elastic, then bounces
      }
      run();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', run);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      resize.disconnect();
      document.removeEventListener('visibilitychange', run);
    };
  }, [still, render]);

  const flip = useCallback(() => {
    const s = state.current;
    s.target += 180;
    if (still) {
      s.yaw = s.target;
      render();
    }
    setTouched(true);
    updateSide();
  }, [still, render, updateSide]);

  /** Arrow keys give the badge a push, for people who can't drag. */
  const nudge = useCallback(
    (direction: 1 | -1) => {
      if (still) return;
      state.current.av += direction * 150;
      setTouched(true);
    },
    [still],
  );

  const pivot = () => {
    const r = frame.current!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top };
  };

  /** The angle, seen from the mount, at which the hand is holding the badge. */
  const handAngle = (x: number, y: number) => {
    const p = pivot();
    return Math.atan2(x - p.x, Math.max(40, y - p.y)) / RAD;
  };

  const reach = (x: number, y: number) => {
    const p = pivot();
    return Math.hypot(x - p.x, y - p.y);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (still || e.button > 0 || pointer.current) return;
    // Links and buttons on the badge keep working as normal.
    if ((e.target as HTMLElement).closest('a, button')) return;
    const s = state.current;
    pointer.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startAt: performance.now(),
      lastX: e.clientX,
      lastAt: performance.now(),
      offset: s.a - handAngle(e.clientX, e.clientY),
      reach: reach(e.clientX, e.clientY) - s.r,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const ptr = pointer.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    const s = state.current;
    if (!ptr.moved && Math.hypot(e.clientX - ptr.startX, e.clientY - ptr.startY) < MOVE_THRESHOLD) return;
    if (!ptr.moved) {
      ptr.moved = true;
      s.dragging = true;
      setTouched(true);
    }
    const now = performance.now();
    const dt = Math.max(0.001, (now - ptr.lastAt) / 1000);
    const angle = clamp(handAngle(e.clientX, e.clientY) + ptr.offset, -MAX_ANGLE, MAX_ANGLE);
    const turn = (e.clientX - ptr.lastX) * 0.4;
    // Velocities are smoothed, so a release carries the real speed of the hand.
    s.av += ((angle - s.a) / dt - s.av) * 0.5;
    s.yawv += (turn / dt - s.yawv) * 0.5;
    // Pulling the hand further from the mount stretches the strap.
    const stretch = clamp((reach(e.clientX, e.clientY) - ptr.reach) * STRETCH_PULL, -MAX_SQUASH * length.current, MAX_STRETCH * length.current);
    s.rv += ((stretch - s.r) / dt - s.rv) * 0.5;
    s.r = stretch;
    s.a = angle;
    s.yaw += turn;
    ptr.lastX = e.clientX;
    ptr.lastAt = now;
  };

  const release = (e: ReactPointerEvent<HTMLElement>) => {
    const ptr = pointer.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    pointer.current = null;
    const s = state.current;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!ptr.moved) {
      // A tap, not a drag: turn the badge over.
      if (e.type !== 'pointercancel' && performance.now() - ptr.startAt < TAP_MS * 3) flip();
      return;
    }
    s.dragging = false;
    s.av = clamp(s.av, -600, 600);
    s.yawv = clamp(s.yawv, -MAX_SPIN, MAX_SPIN);
    s.rv = clamp(s.rv, -900, 900);
    // A flick spins it further; a gentle drag falls back to whichever face is nearer.
    s.target = Math.round((s.yaw + s.yawv * 0.15) / 180) * 180;
    updateSide();
  };

  return {
    frame,
    strap,
    side,
    touched,
    flip,
    nudge,
    values: { strapRotate, cardRotate, cardX, cardY, rotateY, rotateX, sheen, parallax, stretchY, stretchX },
    handlers: { onPointerDown, onPointerMove, onPointerUp: release, onPointerCancel: release },
  };
}
