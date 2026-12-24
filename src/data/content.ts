// Typed view of the JSON files in /content. The words live there (edit them in /admin), not here.
import type { LucideIcon } from 'lucide-react';
import type { Accent } from '../lib/accents';
import type { Lang } from '../i18n/ui';
import { iconFor } from '../content/icons';
import { files, localize } from '../content/source';

export type SectionId = 'experience' | 'work' | 'services' | 'automation' | 'about' | 'education' | 'ai' | 'contact';

export interface Service {
  icon: LucideIcon;
  accent: Accent;
  kicker: string;
  title: string;
  description: string;
  tech: string[];
}

export interface Project {
  /** Text shown in the browser-bar pill: the real domain once known, otherwise the project name. */
  label: string;
  url?: string;
  image: string;
  imageAlt: string;
  accent: Accent;
  category: string;
  title: string;
  description: string;
  /** Technologies; leave empty when the stack isn't listed. */
  tags: string[];
  siteIcon: 'globe' | 'shield' | 'code' | 'cart';
}

export interface TimelineEntry {
  role: string;
  org: string;
  badge: string;
  period: string;
  place?: string;
  accent: Accent;
  current?: boolean;
  /** Short line under the organisation, e.g. field of study and honours. */
  note?: string;
  /** Logo shown in the timeline node (public path); falls back to `badge`. */
  logo?: string;
  /** Logo artwork sits on a dark background. */
  logoDark?: boolean;
  points?: string[];
  /** Technologies shown as tags under the matching point (same order as `points`). */
  pointTech?: string[][];
}

type RawTimeline = Omit<TimelineEntry, 'points' | 'pointTech'> & { points?: { text: string; tech: string[] }[] };

const timeline = (entries: unknown): TimelineEntry[] =>
  (entries as RawTimeline[]).map(({ points, ...entry }) =>
    !points?.length
      ? entry
      : {
          ...entry,
          points: points.map((p) => p.text),
          ...(points.some((p) => p.tech.length) ? { pointTech: points.map((p) => p.tech) } : {}),
        },
  );

/** Everything the page renders, in one language. */
export function build(lang: Lang) {
  const { settings, hero, services, automation, projects, skills, experience, education } = localize(files, lang);

  // The order here is the order on the page; it drives the section numbers, navigation and backgrounds.
  const sections = (settings.sections as unknown as { id: SectionId; eyebrow: string; nav?: string; visible: boolean }[])
    .filter((s) => s.visible)
    .map(({ visible: _, ...section }) => section);

  const withIcon = <T extends object>(items: T[]) =>
    items.map((item) => {
      const { icon, accent } = item as { icon: string; accent: string };
      return { ...(item as Omit<T, 'icon' | 'accent'>), icon: iconFor(icon), accent: accent as Accent };
    });

  return {
    site: settings.site,
    images: settings.images,
    cv: settings.cv,
    chatbotFacts: settings.chatbotFacts,
    sections,
    navLinks: [
      { id: 'top', label: settings.homeLabel },
      ...sections.flatMap((s) => (s.nav ? [{ id: s.id as string, label: s.nav }] : [])),
    ],
    heroStack: hero.stack,
    heroHighlights: hero.highlights,
    heroTags: hero.tags,
    introFacts: hero.introFacts,
    services: withIcon(services.items) as Service[],
    pipelineNodes: withIcon(automation.pipeline),
    workflows: automation.workflows.map((w) => ({ ...w, accent: w.accent as Accent })),
    projects: projects.items as unknown as Project[],
    techCategories: withIcon(skills.items),
    experience: timeline(experience.items),
    education: timeline(education.items),
  };
}

// Language-independent values (order, ids, URLs, images) for components that don't need translations.
export const { site, images, cv, sections, projects } = build('en');

export function sectionNumber(id: string): string {
  return String(sections.findIndex((s) => s.id === id) + 1).padStart(2, '0');
}
