import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { useLang } from '../i18n/LangProvider';
import { accents } from '../lib/accents';
import { Reveal } from '../components/ui/Reveal';
import { PulseDot, Section, SectionHeading, SectionLabel } from '../components/ui/primitives';

const STEP_MS = 950;
const HOLD_MS = 1800;
const RESTART_MS = 700;

/**
 * Drives the demo: a pulse moves through the steps one by one, rests on the last, then starts again with
 * the next example. Only runs while the section is on screen; with reduced motion everything is shown done.
 */
function useFlow(count: number, running: boolean, still: boolean) {
  const [active, setActive] = useState(still ? count - 1 : -1);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (still) {
      setActive(count - 1);
      return;
    }
    if (!running) return;
    let step = -1;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      step += 1;
      if (step >= count) {
        step = -1;
        setActive(-1);
        setRound((r) => r + 1);
        timer = setTimeout(next, RESTART_MS);
        return;
      }
      setActive(step);
      timer = setTimeout(next, step === count - 1 ? HOLD_MS : STEP_MS);
    };
    timer = setTimeout(next, 500);
    return () => clearTimeout(timer);
  }, [count, running, still]);

  return { active, round };
}

export function Automation() {
  const { t, content } = useLang();
  const { pipelineNodes, workflows } = content;
  const still = Boolean(useReducedMotion());
  const panel = useRef<HTMLDivElement>(null);
  const visible = useInView(panel, { margin: '-15% 0px' });
  const { active, round } = useFlow(pipelineNodes.length, visible, still);

  const last = pipelineNodes.length - 1;
  const progress = active < 0 ? 0 : active / last;
  const workflow = workflows[round % workflows.length];
  const glide = { duration: still ? 0 : STEP_MS / 1000, ease: 'linear' as const };

  return (
    <Section id="automation" labelledBy="automation-title">
      <div className="mx-auto max-w-5xl space-y-10">
        <div className="max-w-3xl">
          <SectionLabel id="automation" />
          <SectionHeading
            id="automation-title"
            className="leading-tight"
            lines={[{ text: t.automation.heading[0] }, { text: t.automation.heading[1], gradient: true }]}
          />
          <Reveal as="div" delay={0.1} className="mt-5 flex flex-wrap gap-2 font-mono text-xs font-semibold text-indigo-700">
            {t.automation.chips.slice(0, 2).map((tool) => (
              <span key={tool} className="rounded-pill border border-indigo-200 bg-indigo-50 px-3 py-1">
                {tool}
              </span>
            ))}
          </Reveal>
        </div>

        <Reveal>
          <div
            ref={panel}
            className="relative overflow-clip rounded-3xl border border-slate-200 bg-white px-5 py-10 shadow-sm sm:px-10 sm:py-14"
            style={{ backgroundImage: 'radial-gradient(rgba(100,116,139,0.16) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
          >
            <motion.div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/15 blur-[90px]" animate={still ? undefined : { x: [0, 40, 0], y: [0, 20, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
            <motion.div aria-hidden="true" className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-cyan-400/15 blur-[90px]" animate={still ? undefined : { x: [0, -40, 0], y: [0, -20, 0] }} transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }} />

            {/* Which example is running: changes every round */}
            <div className="relative mb-10 flex min-h-8 items-center justify-center sm:mb-14" aria-live="off">
              <AnimatePresence mode="wait">
                <motion.span
                  key={workflow.title}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-center gap-2 rounded-pill border border-slate-200 bg-white px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-wider text-slate-800 uppercase shadow-sm"
                >
                  <PulseDot className="bg-indigo-600" />
                  {workflow.title}
                  <span className="rounded-pill bg-indigo-50 px-2 py-0.5 text-[10px] text-indigo-700">{workflow.badge}</span>
                </motion.span>
              </AnimatePresence>
            </div>

            <ol className="relative grid grid-cols-1 gap-8 md:grid-cols-5 md:gap-2" aria-label={t.automation.diagramTitle}>
              {/* Connector with the pulse travelling along it: vertical on phones, horizontal from md up */}
              <span aria-hidden="true" className="absolute top-7 bottom-7 left-7 w-[3px] -translate-x-1/2 rounded-full bg-slate-200 md:hidden" />
              <motion.span aria-hidden="true" className="absolute top-7 bottom-7 left-7 w-[3px] origin-top -translate-x-1/2 rounded-full bg-gradient-to-b from-indigo-500 to-cyan-500 md:hidden" animate={{ scaleY: progress }} transition={glide} />
              <span aria-hidden="true" className="absolute top-9 right-[10%] left-[10%] hidden h-[3px] -translate-y-1/2 rounded-full bg-slate-200 md:block" />
              <motion.span aria-hidden="true" className="absolute top-9 right-[10%] left-[10%] hidden h-[3px] origin-left -translate-y-1/2 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 md:block" animate={{ scaleX: progress }} transition={glide} />
              {!still && active >= 0 && (
                <>
                  <motion.span aria-hidden="true" className="absolute top-7 left-7 hidden h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgba(99,102,241,0.35),0_0_18px_6px_rgba(99,102,241,0.55)] max-md:block" animate={{ top: `calc(1.75rem + (100% - 3.5rem) * ${progress})` }} transition={glide} />
                  <motion.span aria-hidden="true" className="absolute top-9 hidden h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgba(99,102,241,0.35),0_0_18px_6px_rgba(99,102,241,0.55)] md:block" animate={{ left: `${10 + 80 * progress}%` }} transition={glide} />
                </>
              )}

              {pipelineNodes.map((node, i) => {
                const a = accents[node.accent];
                const Icon = node.icon;
                const on = i === active;
                const reached = i <= active;
                return (
                  <li key={node.title} className="relative flex items-center gap-4 md:flex-col md:gap-4">
                    <motion.span
                      className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 bg-white md:h-[72px] md:w-[72px]"
                      animate={{
                        scale: on ? 1.12 : 1,
                        borderColor: reached ? `rgb(${a.rgb})` : 'rgba(148,163,184,0.5)',
                        boxShadow: on ? `0 0 0 8px rgba(${a.rgb},0.14), 0 12px 30px rgba(${a.rgb},0.35)` : `0 0 0 0 rgba(${a.rgb},0), 0 2px 6px rgba(15,23,42,0.06)`,
                      }}
                      transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                    >
                      {on && !still && (
                        <motion.span
                          key={`${round}-${i}`}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full border-2"
                          style={{ borderColor: `rgb(${a.rgb})` }}
                          initial={{ scale: 1, opacity: 0.7 }}
                          animate={{ scale: 1.9, opacity: 0 }}
                          transition={{ duration: 0.9, ease: 'easeOut' }}
                        />
                      )}
                      <Icon aria-hidden="true" size={26} style={{ color: reached ? `rgb(${a.rgb})` : undefined }} className={reached ? '' : 'text-slate-400'} />
                      {i === last && active === last && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 14 }}
                          className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md ring-2 ring-white"
                        >
                          <Check size={14} strokeWidth={3} />
                        </motion.span>
                      )}
                    </motion.span>
                    <span className={`font-display text-base font-bold transition-colors duration-300 md:text-center ${reached ? 'text-slate-900' : 'text-slate-500'}`}>{node.title}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </Reveal>

        <Reveal className="flex justify-center">
          <a
            href="#contact"
            className="group/cta inline-flex items-center gap-2 rounded-pill bg-indigo-600 px-6 py-3 font-mono text-xs font-bold tracking-wider whitespace-nowrap text-white uppercase shadow-md shadow-indigo-600/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
          >
            {t.automation.ctaButton}
            <ArrowRight aria-hidden="true" size={15} className="transition-transform group-hover/cta:translate-x-1" />
          </a>
        </Reveal>
      </div>
    </Section>
  );
}
