// One brand colour. Cards, tabs, timelines and icons all read their colours from here, so the whole site
// stays on indigo. The old per-card accents (sky, emerald, amber) point at the same set on purpose:
// existing content can keep naming an accent, and nobody can bring a rainbow back by accident.
// Full class strings so Tailwind can statically detect them.
export type Accent = 'indigo' | 'sky' | 'emerald' | 'amber';

interface AccentClasses {
  text: string;
  hoverText: string;
  groupHoverText: string;
  hoverBorder: string;
  hoverShadow: string;
  iconBox: string;
  dot: string;
  pill: string;
  strongChip: string;
  numberFaded: string;
  nodeRing: string;
  rgb: string;
}

const indigo: AccentClasses = {
  text: 'text-indigo-600',
  hoverText: 'hover:text-indigo-800',
  groupHoverText: 'group-hover:text-indigo-600',
  hoverBorder: 'hover:border-indigo-400',
  hoverShadow: 'hover:shadow-indigo-500/10',
  iconBox: 'bg-indigo-50 border-indigo-200 text-indigo-600',
  dot: 'bg-indigo-500',
  pill: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  strongChip: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  numberFaded: 'text-indigo-600/40 group-hover:text-indigo-600',
  nodeRing: 'border-indigo-600 text-indigo-700',
  rgb: '79, 70, 229',
};

export const accents: Record<Accent, AccentClasses> = { indigo, sky: indigo, emerald: indigo, amber: indigo };
