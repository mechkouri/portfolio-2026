import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { ArrowRight, Check, ClipboardList, Gauge, Layers, Plug, Rocket, ScanEye, Search, ShieldCheck, TriangleAlert, Wrench, Zap, type LucideIcon } from 'lucide-react';
import { useLang } from '../i18n/LangProvider';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { Section, SectionHeading, SectionLabel } from '../components/ui/primitives';

// Same order as the rows and steps in i18n/ui.ts.
const TOPIC_ICONS: LucideIcon[] = [Layers, ShieldCheck, Gauge, Search, Plug, Wrench];
const STEP_ICONS: LucideIcon[] = [ClipboardList, Zap, ScanEye, Rocket];

const SWITCH_MS = 3400;
const PAUSE_AFTER_CLICK_MS = 12_000;
const WARN = '100, 116, 139'; // slate: the muted AI-alone state
const OK = '79, 70, 229'; // brand indigo

/**
 * The positioning section, as one demo: the same six topics, "AI alone" against "AI + engineer".
 * It flips by itself while on screen (and the visitor can flip it), each tile switching in a wave.
 */
export function AiEngineering() {
  const { t } = useLang();
  const ai = t.ai;
  const still = Boolean(useReducedMotion());
  const demo = useRef<HTMLDivElement>(null);
  const visible = useInView(demo, { margin: '-15% 0px' });
  const [engineer, setEngineer] = useState(true);
  const pausedUntil = useRef(0);

  useEffect(() => {
    if (still || !visible) return;
    // Starts on "AI alone" so the section opens with the problem, then shows the fix.
    setEngineer(false);
    const first = setTimeout(() => setEngineer(true), 1300);
    const timer = setInterval(() => {
      if (Date.now() > pausedUntil.current) setEngineer((v) => !v);
    }, SWITCH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [still, visible]);

  const choose = (value: boolean) => {
    pausedUntil.current = Date.now() + PAUSE_AFTER_CLICK_MS;
    setEngineer(value);
  };

  const modes = [
    { value: false, label: ai.short.alone },
    { value: true, label: ai.short.engineer },
  ];

  return (
    <Section id="ai" labelledBy="ai-title">
      <div className="mx-auto max-w-5xl space-y-10">
        <div className="max-w-3xl">
          <SectionLabel id="ai" />
          <SectionHeading
            id="ai-title"
            className="leading-tight"
            lines={[{ text: ai.heading[0] }, { text: ai.heading[1], gradient: true }]}
          />
        </div>

        <Reveal>
          <div
            ref={demo}
            className="relative overflow-clip rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
            style={{ backgroundImage: 'radial-gradient(rgba(100,116,139,0.16) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
          >
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-16 h-72 w-72 rounded-full blur-[90px]"
              animate={{ backgroundColor: engineer ? 'rgba(79,70,229,0.14)' : 'rgba(100,116,139,0.14)' }}
              transition={{ duration: 0.8 }}
            />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-indigo-500/12 blur-[90px]" />

            {/* Switch */}
            <div className="relative mb-6 flex flex-wrap items-center justify-between gap-4 sm:mb-8">
              <div role="group" aria-label={ai.withMe} className="relative inline-flex rounded-pill border border-slate-200 bg-slate-100 p-1">
                {modes.map((mode) => (
                  <button
                    key={String(mode.value)}
                    type="button"
                    aria-pressed={engineer === mode.value}
                    onClick={() => choose(mode.value)}
                    className={`relative z-10 rounded-pill px-4 py-2 font-mono text-[11px] font-bold tracking-wider whitespace-nowrap uppercase transition-colors sm:px-5 ${engineer === mode.value ? (mode.value ? 'text-white' : 'text-slate-900') : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    {engineer === mode.value && (
                      <motion.span
                        layoutId="ai-switch"
                        aria-hidden="true"
                        className={`absolute inset-0 -z-10 rounded-pill shadow-md ${mode.value ? 'bg-indigo-600 shadow-indigo-600/30' : 'bg-white shadow-slate-900/10'}`}
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    {mode.label}
                  </button>
                ))}
              </div>

              <span aria-hidden="true" className="flex items-baseline gap-1 font-mono text-xs font-bold tracking-wider text-slate-500">
                <motion.span key={String(engineer)} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={`text-2xl ${engineer ? 'text-indigo-600' : 'text-slate-400'}`}>
                  {engineer ? ai.rows.length : 0}
                </motion.span>
                /{ai.rows.length}
              </span>
            </div>

            {/* The six topics */}
            <ul className="relative grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
              {ai.rows.map((row, i) => {
                const Icon = TOPIC_ICONS[i];
                const rgb = engineer ? OK : WARN;
                return (
                  <motion.li
                    key={row.topic}
                    className="relative overflow-hidden rounded-2xl border-2 bg-white p-4 sm:p-5"
                    animate={{
                      borderColor: `rgba(${rgb}, ${engineer ? 0.45 : 0.4})`,
                      boxShadow: engineer ? `0 10px 28px rgba(${OK}, 0.14)` : '0 2px 6px rgba(15,23,42,0.05)',
                      y: engineer ? -2 : 0,
                    }}
                    transition={{ duration: 0.5, delay: still ? 0 : i * 0.07 }}
                  >
                    <div className="flex items-start justify-between">
                      <motion.span
                        className="flex h-11 w-11 items-center justify-center rounded-xl"
                        animate={{ backgroundColor: `rgba(${rgb}, 0.14)`, color: `rgb(${rgb})` }}
                        transition={{ duration: 0.5, delay: still ? 0 : i * 0.07 }}
                      >
                        <Icon aria-hidden="true" size={22} />
                      </motion.span>

                      <AnimatePresence mode="wait" initial={false}>
                        <motion.span
                          key={String(engineer)}
                          aria-hidden="true"
                          initial={{ scale: 0, rotate: -90 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0, rotate: 90 }}
                          transition={{ type: 'spring', stiffness: 460, damping: 18, delay: still ? 0 : i * 0.07 }}
                          className={`flex h-7 w-7 items-center justify-center rounded-full text-white ${engineer ? 'bg-indigo-600' : 'bg-slate-400'}`}
                        >
                          {engineer ? <Check size={15} strokeWidth={3} /> : <TriangleAlert size={14} strokeWidth={2.5} />}
                        </motion.span>
                      </AnimatePresence>
                    </div>

                    <h3 className="mt-4 font-display text-base font-bold text-slate-900 sm:text-lg">{row.topic}</h3>

                    <span aria-hidden="true" className="mt-3 block h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <motion.span
                        className="block h-full origin-left rounded-full"
                        animate={{ scaleX: engineer ? 1 : 0.28, backgroundColor: `rgb(${rgb})` }}
                        transition={{ duration: 0.7, delay: still ? 0 : i * 0.07, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </span>
                    {/* The full sentences stay available to screen readers */}
                    <span className="sr-only">{engineer ? row.me : row.ai}</span>
                  </motion.li>
                );
              })}
            </ul>
          </div>
        </Reveal>

        {/* How it works: four short steps */}
        <Stagger as="ul" className="relative grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" stagger={0.1}>
          {ai.steps.map((step, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <StaggerItem
                as="li"
                key={step.title}
                className="group relative flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/10"
              >
                <span title={step.text} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-transform duration-300 group-hover:scale-110">
                  <Icon aria-hidden="true" size={21} />
                </span>
                <span className="min-w-0">
                  <span className="block font-mono text-[10px] font-bold tracking-wider text-indigo-600">{String(i + 1).padStart(2, '0')}</span>
                  <span className="block font-display text-sm font-bold text-slate-900 sm:text-base">{step.title}</span>
                </span>
                <span className="sr-only">{step.text}</span>
              </StaggerItem>
            );
          })}
        </Stagger>

        <Reveal className="flex justify-center">
          <a
            href="#contact"
            className="group inline-flex items-center gap-2 rounded-pill bg-indigo-600 px-6 py-3 font-mono text-xs font-bold tracking-wider whitespace-nowrap text-white uppercase shadow-md shadow-indigo-600/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
          >
            {ai.ctaButton}
            <ArrowRight aria-hidden="true" size={15} className="transition-transform group-hover:translate-x-1" />
          </a>
        </Reveal>
      </div>
    </Section>
  );
}
