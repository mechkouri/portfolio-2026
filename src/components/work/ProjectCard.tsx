import { memo, useState, type PointerEvent } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import { ArrowRight, Code, Globe, ShieldCheck, ShoppingCart } from 'lucide-react';
import type { Project } from '../../data/content';
import { useLang } from '../../i18n/LangProvider';
import { accents } from '../../lib/accents';
import { useDeviceCapabilities } from '../../hooks/useDeviceCapabilities';
import { cn, Tag } from '../ui/primitives';

const siteIcons = { globe: Globe, shield: ShieldCheck, code: Code, cart: ShoppingCart };
const TILT = 5;
// Bump when the screenshots in public/images/projects change: they are cached for a week, so the URL must change too.
const IMAGE_VERSION = 3;

/** Browser-framed project card: tilts toward the cursor, with a spotlight and a page preview that scrolls on hover. */
export const ProjectCard = memo(function ProjectCard({ project }: { project: Project }) {
  const { canHover } = useDeviceCapabilities();
  const { t } = useLang();
  const a = accents[project.accent];
  const SiteIcon = siteIcons[project.siteIcon];
  // The screenshot is the whole page, down to the footer. Scroll it at a steady pace: the longer the page, the longer the glide.
  const [aspect, setAspect] = useState(3);
  const glide = Math.min(16, Math.max(5, aspect * 1.6));

  const rotateX = useSpring(0, { stiffness: 200, damping: 20 });
  const rotateY = useSpring(0, { stiffness: 200, damping: 20 });
  const mx = useMotionValue(-200);
  const my = useMotionValue(-200);
  const spotlight = useMotionTemplate`radial-gradient(360px circle at ${mx}px ${my}px, rgba(${a.rgb}, 0.10), transparent 70%)`;

  const onMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    rotateY.set(((e.clientX - r.left) / r.width - 0.5) * TILT * 2);
    rotateX.set(-((e.clientY - r.top) / r.height - 0.5) * TILT * 2);
    mx.set(e.clientX - r.left);
    my.set(e.clientY - r.top);
  };
  const onLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
    mx.set(-200);
    my.set(-200);
  };

  return (
    <motion.article
      onPointerMove={canHover ? onMove : undefined}
      onPointerLeave={canHover ? onLeave : undefined}
      style={{ rotateX, rotateY, transformPerspective: 1200 }}
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-[border-color,box-shadow] duration-500 hover:shadow-xl focus-within:shadow-xl',
        a.hoverBorder,
        a.hoverShadow,
      )}
    >
      <motion.div aria-hidden="true" style={{ background: spotlight }} className="pointer-events-none absolute inset-0 z-10" />

      <div className="flex h-9 shrink-0 items-center justify-between border-b border-slate-200 bg-slate-100 px-3.5">
        <div aria-hidden="true" className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
        </div>
        <span className="max-w-[190px] truncate rounded-pill border border-slate-200 bg-white px-3 py-0.5 font-mono text-[10px] text-slate-600 shadow-xs">
          {project.label}
        </span>
        <SiteIcon aria-hidden="true" size={14} className="text-slate-400" />
      </div>

      {/* Full-page screenshot; scrolls to the bottom on hover/focus */}
      <div className="relative h-[340px] overflow-hidden bg-slate-100 sm:h-[380px]">
        <img
          src={project.image.includes('?') ? project.image : `${project.image}?v=${IMAGE_VERSION}`} // preview uploads already carry a query
          alt={project.imageAlt}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={(e) => setAspect(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)}
          style={{ transitionDuration: `${glide}s` }}
          className="w-full object-cover object-top transition-transform ease-in-out group-focus-within:-translate-y-[calc(100%-340px)] group-hover:-translate-y-[calc(100%-340px)] sm:group-focus-within:-translate-y-[calc(100%-380px)] sm:group-hover:-translate-y-[calc(100%-380px)]"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-white/30 via-transparent to-transparent" />
      </div>

      <div className="flex flex-1 flex-col justify-between p-6">
        <div>
          <p className={cn('font-mono text-[10px] font-bold tracking-wider uppercase', a.text)}>{project.category}</p>
          <h3 className={cn('mt-1 mb-2 font-display text-xl font-bold text-slate-900 transition-colors', a.groupHoverText)}>{project.title}</h3>
          <p className="mb-4 text-sm leading-relaxed text-slate-600">{project.description}</p>
        </div>
        <div>
          {project.tags.length > 0 && (
            <ul className="mb-4 flex flex-wrap gap-1.5 font-mono text-[11px] text-slate-600" aria-label={t.work.technologies}>
              {project.tags.map((t) => (
                <li key={t}>
                  <Tag>{t}</Tag>
                </li>
              ))}
            </ul>
          )}
          <a
            href={project.url ?? '#contact'}
            {...(project.url ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className={cn('group/btn relative z-20 inline-flex items-center gap-1.5 font-mono text-xs font-bold', a.text, a.hoverText)}
          >
            <span>{project.url ? t.work.viewProject : t.work.similar}</span>
            <span className="sr-only">: {project.title}</span>
            <ArrowRight aria-hidden="true" size={12} className="transition-transform group-hover/btn:translate-x-1" />
          </a>
        </div>
      </div>
    </motion.article>
  );
});
