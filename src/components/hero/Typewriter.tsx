import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';

const TYPE_MS = 65;
const DELETE_MS = 32;
const HOLD_MS = 1700;
const GAP_MS = 350;

/**
 * Types each phrase letter by letter, holds it, deletes it and moves on to the next, forever.
 * The element is hidden from screen readers (the full text is given elsewhere); with reduced motion
 * it shows the phrases at once, joined, and nothing moves.
 */
export function Typewriter({ phrases }: { phrases: string[] }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState('');
  const key = phrases.join('|');

  useEffect(() => {
    if (still || phrases.length === 0) return;
    let index = 0;
    let length = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const phrase = phrases[index];
      if (!deleting) {
        length += 1;
        setShown(phrase.slice(0, length));
        if (length === phrase.length) {
          deleting = true;
          timer = setTimeout(tick, HOLD_MS);
          return;
        }
        timer = setTimeout(tick, TYPE_MS + Math.random() * 40);
      } else {
        length -= 1;
        setShown(phrase.slice(0, length));
        if (length === 0) {
          deleting = false;
          index = (index + 1) % phrases.length;
          timer = setTimeout(tick, GAP_MS);
          return;
        }
        timer = setTimeout(tick, DELETE_MS);
      }
    };

    setShown('');
    timer = setTimeout(tick, 600);
    return () => clearTimeout(timer);
    // `key` changes when the language does, which restarts the loop with the new phrases.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, still]);

  if (still) return <span className="font-semibold text-slate-900">{phrases.join(' · ')}</span>;

  return (
    <span className="inline-flex min-h-[1.5em] items-center">
      <span aria-hidden="true" className="mr-2 text-indigo-400">
        &gt;
      </span>
      <span className="font-semibold text-slate-900">{shown}</span>
      <span aria-hidden="true" className="ml-0.5 inline-block h-[1.15em] w-[2px] animate-[caret-blink_1s_steps(1)_infinite] bg-indigo-600" />
    </span>
  );
}
