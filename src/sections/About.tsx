import { images } from '../data/content';
import { motion, useReducedMotion } from 'motion/react';
import { Feather, Repeat2, Zap, type LucideIcon } from 'lucide-react';
import { useLang } from '../i18n/LangProvider';
import { Reveal, Stagger, StaggerItem } from '../components/ui/Reveal';
import { Section, SectionHeading, SectionLabel } from '../components/ui/primitives';

// "Build fast. Automate more. Keep it simple." as three icons, in the same order.
const PRINCIPLE_ICONS: LucideIcon[] = [Zap, Repeat2, Feather];

/** Where each fact floats around the photo, and how its bobbing is timed. */
const CHIP_PLACES = [
  { place: '-left-3 top-10 sm:-left-8', delay: 0 },
  { place: '-right-3 top-1/2 sm:-right-8', delay: 1.1 },
  { place: 'left-6 -bottom-5 sm:left-2', delay: 2.2 },
];

export function About() {
  const { t, content } = useLang();
  const { introFacts, site } = content;
  const still = Boolean(useReducedMotion());
  // The quote splits into its three short sentences.
  const principles = t.about.quote.split(/\.\s*/).filter(Boolean);

  return (
    <Section id="about" labelledBy="about-title">
      <div className="mx-auto max-w-6xl">
        <SectionLabel id="about" />
        <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-8 lg:col-span-7">
            <SectionHeading
              id="about-title"
              className="leading-tight"
              lines={[{ text: t.about.heading[0] }, { text: t.about.heading[1], gradient: true }]}
            />
            <Reveal as="p" className="max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg">
              {t.about.p1(site.location)}
            </Reveal>

            <div>
              <Reveal as="p" delay={0.05} className="mb-3 font-mono text-[11px] font-bold tracking-widest text-slate-600 uppercase">
                {t.about.approach}
              </Reveal>
              <Stagger as="ul" className="grid grid-cols-1 gap-3 sm:grid-cols-3" stagger={0.1}>
                {principles.map((text, i) => {
                  const Icon = PRINCIPLE_ICONS[i] ?? Zap;
                  return (
                    <StaggerItem
                      as="li"
                      key={text}
                      className="group flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/10 sm:flex-col sm:items-start sm:gap-4"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-all duration-300 group-hover:rotate-6 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white">
                        <Icon aria-hidden="true" size={21} />
                      </span>
                      <span className="font-display text-lg leading-tight font-bold text-slate-900">{text}</span>
                    </StaggerItem>
                  );
                })}
              </Stagger>
            </div>
          </div>

          {/* Photo with floating facts */}
          <Reveal className="lg:col-span-5">
            <div className="relative mx-auto w-full max-w-sm">
              <div aria-hidden="true" className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-indigo-500/25 to-cyan-400/25 blur-2xl" />
              <div className="relative rounded-[1.75rem] bg-gradient-to-br from-indigo-500 to-cyan-400 p-[2px] shadow-xl shadow-indigo-500/15">
                <div className="overflow-hidden rounded-[calc(1.75rem-2px)] bg-white">
                  <img
                    src={images.portraitOffice}
                    alt={t.about.portraitAlt(site.name)}
                    width={512}
                    height={512}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/5] w-full object-cover object-[50%_30%]"
                  />
                </div>
              </div>

              {introFacts.map((fact, i) => (
                <motion.div
                  key={fact.title}
                  animate={still ? undefined : { y: [0, -7, 0] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: CHIP_PLACES[i].delay }}
                  className={`absolute ${CHIP_PLACES[i].place} rounded-2xl border border-slate-200 bg-white/90 px-4 py-2.5 shadow-lg shadow-slate-900/10 backdrop-blur-md`}
                >
                  <span className="block font-display text-lg leading-none font-black text-indigo-600">{fact.title}</span>
                  <span className="mt-1 block font-mono text-[10px] tracking-wider text-slate-600 uppercase">{fact.label}</span>
                </motion.div>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
