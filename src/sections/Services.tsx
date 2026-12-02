import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react';
import { useLang } from '../i18n/LangProvider';
import { accents } from '../lib/accents';
import { Reveal } from '../components/ui/Reveal';
import { cn, Section, SectionHeading, SectionLabel } from '../components/ui/primitives';

const ADVANCE_MS = 6000;
const PAUSE_AFTER_CLICK_MS = 20_000;

/**
 * What I do and what I work with, in one place: four services to pick from (they also advance by themselves),
 * each showing its technologies, and under them the whole toolbox as two slow, counter-moving rows.
 */
export function Services() {
  const { t, content } = useLang();
  const { services, techCategories } = content;
  const still = Boolean(useReducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const visible = useInView(root, { margin: '-20% 0px' });
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const resume = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (still || !auto || !visible) return;
    const timer = setInterval(() => setActive((i) => (i + 1) % services.length), ADVANCE_MS);
    return () => clearInterval(timer);
  }, [still, auto, visible, services.length, active]);

  useEffect(() => () => clearTimeout(resume.current), []);

  const choose = (i: number) => {
    setActive(i);
    setAuto(false);
    clearTimeout(resume.current);
    resume.current = setTimeout(() => setAuto(true), PAUSE_AFTER_CLICK_MS);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + services.length) % services.length;
    choose(next);
    root.current?.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus();
  };

  // Every tool once, tagged with its group's colour, split over two rows.
  const tools = useMemo(() => {
    const seen = new Set<string>();
    return techCategories.flatMap((cat) => cat.items.filter((item) => !seen.has(item) && seen.add(item)).map((item) => ({ item, dot: accents[cat.accent].dot })));
  }, [techCategories]);
  const rows = [tools.filter((_, i) => i % 2 === 0), tools.filter((_, i) => i % 2 === 1)];

  const service = services[active];
  const a = accents[service.accent];
  const Icon = service.icon;

  return (
    <Section id="services" labelledBy="services-title">
      <div ref={root} className="mx-auto max-w-6xl space-y-10">
        <div>
          <SectionLabel id="services" />
          <SectionHeading id="services-title" className="mb-2" lines={[{ text: t.services.heading }]} />
        </div>

        <Reveal>
          <div
            className="relative overflow-clip rounded-3xl border border-slate-200 bg-white shadow-sm"
            style={{ backgroundImage: 'radial-gradient(rgba(100,116,139,0.16) 1px, transparent 1px)', backgroundSize: '22px 22px' }}
          >
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-20 h-80 w-80 rounded-full blur-[100px]"
              animate={{ backgroundColor: `rgba(${a.rgb}, 0.18)` }}
              transition={{ duration: 0.8 }}
            />

            {/* The four services */}
            <div role="tablist" aria-label={t.services.heading} onKeyDown={onKeyDown} className="relative grid grid-cols-2 border-b border-slate-200 lg:grid-cols-4">
              {services.map((s, i) => {
                const on = i === active;
                const Tab = s.icon;
                const sa = accents[s.accent];
                return (
                  <button
                    key={s.title}
                    id={`service-tab-${i}`}
                    data-tab={i}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-controls="service-panel"
                    tabIndex={on ? 0 : -1}
                    onClick={() => choose(i)}
                    className={cn(
                      'relative flex flex-col items-start gap-3 p-4 text-left transition-colors sm:p-5 lg:flex-row lg:items-center',
                      i % 2 === 1 && 'border-l border-slate-200',
                      i >= 2 && 'border-t border-slate-200 lg:border-t-0',
                      i > 0 && 'lg:border-l lg:border-slate-200',
                      on ? 'bg-white/80' : 'bg-slate-50/60 hover:bg-white/60',
                    )}
                  >
                    <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all duration-300', on ? sa.iconBox : 'border-slate-200 bg-white text-slate-400')}>
                      <Tab aria-hidden="true" size={21} />
                    </span>
                    <span className={cn('font-display text-sm leading-tight font-bold transition-colors sm:text-base', on ? 'text-slate-900' : 'text-slate-500')}>{s.title}</span>
                    {on && (
                      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] bg-slate-200/70">
                        <motion.span
                          key={`${active}-${auto}`}
                          className={cn('block h-full origin-left', sa.dot)}
                          initial={{ scaleX: auto && !still ? 0 : 1 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: auto && !still ? ADVANCE_MS / 1000 : 0.3, ease: 'linear' }}
                        />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* The selected service */}
            <div id="service-panel" role="tabpanel" aria-labelledby={`service-tab-${active}`} className="relative min-h-[17rem] p-6 sm:p-10">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.35 }}
                  className="grid items-center gap-8 md:grid-cols-[1fr_1.1fr] md:gap-12"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
                    <span className="relative mt-1 flex h-16 w-16 shrink-0 items-center justify-center">
                      {!still && (
                        <>
                          <motion.span aria-hidden="true" className="absolute inset-0 rounded-2xl border-2" style={{ borderColor: `rgb(${a.rgb})` }} animate={{ scale: [1, 1.5], opacity: [0.5, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }} />
                          <motion.span aria-hidden="true" className="absolute inset-0 rounded-2xl border-2" style={{ borderColor: `rgb(${a.rgb})` }} animate={{ scale: [1, 1.5], opacity: [0.5, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut', delay: 1.1 }} />
                        </>
                      )}
                      <span className={cn('relative flex h-16 w-16 items-center justify-center rounded-2xl border shadow-sm', a.iconBox)}>
                        <Icon aria-hidden="true" size={30} />
                      </span>
                    </span>
                    <div>
                      <p className={cn('font-mono text-[11px] font-bold tracking-wider uppercase', a.text)}>{service.kicker}</p>
                      <h3 className="mt-1 font-display text-2xl font-black tracking-tight text-slate-900 uppercase sm:text-3xl">{service.title}</h3>
                      <p className="mt-3 max-w-md leading-relaxed text-slate-600">{service.description}</p>
                    </div>
                  </div>

                  <ul className="flex flex-wrap content-center gap-2.5" aria-label={`${service.title}: ${t.services.tech}`}>
                    {service.tech.map((tech, i) => (
                      <motion.li
                        key={tech}
                        initial={{ opacity: 0, scale: 0.6, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 380, damping: 20, delay: still ? 0 : 0.12 + i * 0.05 }}
                        className={cn('rounded-pill border px-3.5 py-1.5 font-mono text-xs font-semibold shadow-sm sm:text-[13px]', a.pill)}
                      >
                        {tech}
                      </motion.li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </Reveal>

        {/* The whole toolbox */}
        <Reveal>
          <p className="mb-4 font-mono text-[11px] font-bold tracking-widest text-slate-500 uppercase">{t.skills.heading}</p>
          <ul className="sr-only">
            {tools.map(({ item }) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {still ? (
            <ul aria-hidden="true" className="flex flex-wrap gap-2">
              {tools.map(({ item, dot }) => (
                <li key={item} className="flex items-center gap-2 rounded-pill border border-slate-200 bg-white px-3.5 py-1.5 font-mono text-xs text-slate-700">
                  <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <div aria-hidden="true" className="space-y-3 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]">
              {rows.map((row, r) => (
                <div key={r} className="flex">
                  <div className={cn('flex w-max shrink-0 gap-3 pr-3 animate-[marquee_70s_linear_infinite] hover:[animation-play-state:paused]', r === 1 && '[animation-direction:reverse]')}>
                    {[...row, ...row].map(({ item, dot }, i) => (
                      <span key={`${item}-${i}`} className="flex items-center gap-2 rounded-pill border border-slate-200 bg-white px-4 py-2 font-mono text-xs whitespace-nowrap text-slate-700 shadow-sm">
                        <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Reveal>
      </div>
    </Section>
  );
}
