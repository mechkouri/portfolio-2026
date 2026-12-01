import { motion, useMotionTemplate, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Hand, RotateCw } from 'lucide-react';
import { useLang } from '../../../i18n/LangProvider';
import { PulseDot } from '../../ui/primitives';
import { useLanyard } from './useLanyard';

/**
 * Hero badge hanging from a lanyard. It swings under gravity, follows a finger or mouse, spins when flicked
 * and turns over to show contact links. The art is drawn in CSS and uses fixed colours, so it stays a dark
 * card in both site themes.
 */
export function LanyardBadge() {
  const { t, content } = useLang();
  const { site } = content;
  const b = t.hero.badge;
  const still = Boolean(useReducedMotion());
  const { frame, strap, side, touched, flip, nudge, values, handlers } = useLanyard(still);
  const { strapRotate, cardRotate, cardX, cardY, rotateY, rotateX, sheen, parallax } = values;

  const sheenPosition = useMotionTemplate`${sheen}% 0`;
  const strapLabel = `${site.name.toUpperCase()} · `.repeat(8);

  const links = [
    { label: site.email, href: `mailto:${site.email}` },
    { label: 'LinkedIn', href: site.linkedin },
    { label: 'GitHub', href: site.github },
    { label: site.phone, href: site.phoneHref },
  ];

  const face =
    'absolute inset-0 overflow-hidden rounded-[1.75rem] border border-[#ffffff26] bg-gradient-to-b from-[#121a34] via-[#0c1226] to-[#1b1f55] text-white shadow-[0_30px_60px_-20px_rgba(2,6,23,0.7)] [backface-visibility:hidden]';
  const slot = <span aria-hidden="true" className="absolute top-3.5 left-1/2 h-3 w-14 -translate-x-1/2 rounded-full bg-black/80 shadow-[inset_0_1px_3px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.12)]" />;
  const sheenLayer = (
    <motion.span
      aria-hidden="true"
      style={{
        backgroundImage: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.2) 47%, rgba(125,211,252,0.16) 54%, transparent 68%)',
        backgroundSize: '260% 100%',
        backgroundPosition: sheenPosition,
      }}
      className="pointer-events-none absolute inset-0 z-20 mix-blend-screen"
    />
  );

  return (
    <div className="relative flex flex-col items-center py-2 lg:py-0">
      <div aria-hidden="true" className="pointer-events-none absolute top-1/3 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-indigo-500/15 blur-[80px]" />

      <div
        ref={frame}
        // The strap's length and the card's width come from these variables; the physics reads the strap's real height.
        className="relative w-[var(--w)] [--strap:6.5rem] [--w:15rem] h-[calc(var(--strap)+var(--w)*1.6+1.5rem)] sm:[--strap:8.5rem] sm:[--w:18rem]"
      >
        {/* Lanyard strap: swings from the mount */}
        <motion.div
          ref={strap}
          aria-hidden="true"
          style={{ rotate: strapRotate, transformOrigin: '50% 0' }}
          className="absolute top-0 left-1/2 -ml-[17px] h-[var(--strap)] w-[34px] overflow-hidden rounded-b-[3px] bg-gradient-to-r from-[#4338ca] via-[#6366f1] to-[#2563eb] shadow-[inset_2px_0_0_rgba(255,255,255,0.25),inset_-2px_0_0_rgba(0,0,0,0.2)]"
        >
          <span className="absolute inset-0 flex items-center justify-center overflow-hidden font-mono text-[9px] font-bold tracking-[0.18em] whitespace-pre text-[#ffffffe6] [text-orientation:mixed] [writing-mode:vertical-rl] rotate-180">
            {strapLabel}
          </span>
        </motion.div>

        {/* Wall mount */}
        <span aria-hidden="true" className="absolute top-0 left-1/2 z-30 h-5 w-16 -translate-x-1/2 -translate-y-1/2 rounded-md bg-gradient-to-b from-zinc-100 to-zinc-400 shadow-md shadow-black/30">
          <span className="absolute top-1/2 left-2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-zinc-500" />
          <span className="absolute top-1/2 right-2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-zinc-500" />
        </span>

        {/* The card hangs from the end of the strap */}
        <motion.div style={{ x: cardX, y: cardY }} className="absolute top-[var(--strap)] left-0 w-full will-change-transform">
          <motion.div style={{ rotate: cardRotate, transformOrigin: '50% 0' }} className="relative w-full">
            {/* Clip and ring, joining strap and card */}
            <svg aria-hidden="true" viewBox="0 0 44 44" className="pointer-events-none absolute -top-[26px] left-1/2 z-30 h-11 w-11 -translate-x-1/2 drop-shadow-md">
              <defs>
                <linearGradient id="clip-metal" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f4f4f5" />
                  <stop offset="1" stopColor="#8b8d94" />
                </linearGradient>
              </defs>
              <rect x="9" y="0" width="26" height="18" rx="4" fill="url(#clip-metal)" />
              <rect x="13" y="3" width="18" height="3" rx="1.5" fill="#fff" opacity="0.55" />
              <ellipse cx="22" cy="30" rx="8.5" ry="11.5" fill="none" stroke="url(#clip-metal)" strokeWidth="3" />
            </svg>

            <div className="relative aspect-[5/8] w-full" style={{ perspective: 1100 }}>
              <motion.div
                role="group"
                aria-roledescription="badge"
                aria-label={b.aria}
                tabIndex={0}
                {...handlers}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    flip();
                  } else if (e.key === 'ArrowLeft') nudge(-1);
                  else if (e.key === 'ArrowRight') nudge(1);
                }}
                style={{ rotateY, rotateX, touchAction: 'pan-y' }}
                className="preserve-3d absolute inset-0 cursor-grab touch-pan-y rounded-[1.75rem] select-none active:cursor-grabbing"
              >
                {/* Front */}
                <div className={face} aria-hidden={side === 'back'}>
                  {slot}
                  {sheenLayer}
                  <div className="absolute inset-x-4 top-9 flex items-center justify-between">
                    <span className="rounded-pill border border-[#818cf8]/40 bg-[#6366f1]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-widest uppercase">{b.tag}</span>
                    <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-widest">
                      <PulseDot />
                      SM // DEV
                    </span>
                  </div>

                  <motion.div style={{ x: parallax }} className="absolute inset-x-4 top-[4.5rem] bottom-[8.6rem] sm:bottom-[9rem] rounded-2xl bg-gradient-to-br from-[#818cf8] via-[#3b82f6] to-[#22d3ee] p-[2px]">
                    <div className="relative h-full w-full overflow-hidden rounded-[calc(1rem-2px)] bg-[#0c1226]">
                      <img
                        src="/images/portrait-studio.webp"
                        alt={t.hero.portraitAlt(site.name)}
                        width={512}
                        height={341}
                        decoding="async"
                        draggable={false}
                        className="pointer-events-none h-full w-full scale-110 object-cover object-[50%_22%]"
                      />
                      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0c1226]/70 via-transparent to-transparent" />
                    </div>
                  </motion.div>

                  <div className="absolute inset-x-4 bottom-4">
                    <p className="font-display text-[1.4rem] leading-[0.95] font-black tracking-tighter uppercase sm:text-[1.65rem]">
                      Said
                      <br />
                      <span className="bg-gradient-to-r from-[#c7d2fe] via-[#bfdbfe] to-[#a5f3fc] bg-clip-text text-transparent">Mechkouri</span>
                    </p>
                    <p className="mt-2 font-mono text-[10px] font-bold tracking-widest text-[#c7d2fe] uppercase">{site.role}</p>
                    <div className="mt-2 flex items-end justify-between gap-3 border-t border-[#ffffff26] pt-2">
                      <span className="font-mono text-[8px] tracking-wider text-[#ffffff99] uppercase sm:text-[9px] sm:tracking-widest">{t.hero.tagsPill}</span>
                      <span aria-hidden="true" className="flex h-4 items-end gap-[2px]">
                        {[10, 16, 7, 14, 9, 16, 6, 12, 16, 8].map((h, i) => (
                          <i key={i} className="w-[2px] bg-[#ffffffb2]" style={{ height: h }} />
                        ))}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Back */}
                <div className={`${face} [transform:rotateY(180deg)]`} aria-hidden={side === 'front'}>
                  {slot}
                  {sheenLayer}
                  <div className="absolute inset-x-5 top-12 bottom-5 flex flex-col">
                    <span className="self-start rounded-pill border border-[#818cf8]/40 bg-[#6366f1]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-widest uppercase">{site.location}, {site.country}</span>
                    <h3 className="mt-4 font-display text-2xl leading-[0.95] font-black tracking-tighter uppercase">{b.backTitle}</h3>
                    <p className="mt-2 text-sm leading-snug text-[#ffffffb2]">{b.backText}</p>

                    <ul className="mt-5 space-y-2">
                      {links.map((link) => (
                        <li key={link.href}>
                          <a
                            href={link.href}
                            target={link.href.startsWith('http') ? '_blank' : undefined}
                            rel={link.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                            tabIndex={side === 'back' ? 0 : -1}
                            className="group/link flex items-center justify-between gap-2 rounded-xl border border-[#ffffff26] bg-[#ffffff0d] px-3 py-2 font-mono text-[11px] font-semibold transition-colors hover:border-[#a5b4fc]/60 hover:bg-[#ffffff1a]"
                          >
                            <span className="truncate">{link.label}</span>
                            <ArrowUpRight aria-hidden="true" size={14} className="shrink-0 text-[#a5b4fc] transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
                          </a>
                        </li>
                      ))}
                    </ul>

                    <p className="mt-auto flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-[#ffffff80] uppercase">
                      <RotateCw aria-hidden="true" size={12} /> {b.backHint}
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      <div className="mt-1 flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
        <button
          type="button"
          onClick={flip}
          className="flex items-center gap-1.5 rounded-pill border border-slate-200 bg-white px-3 py-1.5 whitespace-nowrap font-mono text-[11px] font-semibold tracking-wider text-slate-700 uppercase shadow-sm transition-colors hover:border-indigo-400"
        >
          <RotateCw aria-hidden="true" size={13} className="text-indigo-600" />
          {b.flip}
        </button>
        <motion.span
          aria-hidden="true"
          animate={{ opacity: touched ? 0 : 1 }}
          className="flex items-center gap-1.5 rounded-pill bg-white/70 px-2.5 py-1 font-mono text-[11px] tracking-wider whitespace-nowrap text-slate-500 uppercase backdrop-blur-sm"
        >
          <Hand size={13} />
          {b.hint}
        </motion.span>
      </div>
    </div>
  );
}
