// Interface strings (labels, buttons, headings, aria text). The words are in content/interface.json.
import { files, localize } from '../content/source';

export type Lang = 'en' | 'fr';

export const LANGS: { code: Lang; label: string; name: string }[] = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'fr', label: 'FR', name: 'Français' },
];

type Fill = Record<string, string | number>;
const fill = (template: string, values: Fill) => template.replace(/\{(\w+)\}/g, (all, key) => String(values[key] ?? all));
const one = (template: string, key: string) => (value: string) => fill(template, { [key]: value });

/** Sentences with a moving part are stored as "… {name} …" in content/interface.json and turned into functions here. */
function dictionary(lang: Lang) {
  const raw = localize(files.interface, lang);
  const { header, footer, hero, work, automation, about, contact } = raw;
  return {
    ...raw,
    header: { ...header, backToTopNamed: one(header.backToTopNamed, 'name') },
    footer: { ...footer, tagline: one(footer.tagline, 'place') },
    hero: {
      ...hero,
      basedIn: one(hero.basedIn, 'place'),
      ribbon: one(hero.ribbon, 'place'),
      portraitAlt: one(hero.portraitAlt, 'name'),
    },
    work: {
      ...work,
      slide: (i: number, n: number) => fill(work.slide, { i, n }),
      showingMany: (a: number, b: number, n: number) => fill(work.showingMany, { a, b, n }),
      showingOne: (a: number, n: number) => fill(work.showingOne, { a, n }),
      goTo: (i: number, title: string) => fill(work.goTo, { i, title }),
    },
    automation: { ...automation, steps: one(automation.steps, 'title') },
    about: { ...about, p1: one(about.p1, 'place'), portraitAlt: one(about.portraitAlt, 'name') },
    contact: { ...contact, linkedin: one(contact.linkedin, 'name') },
  };
}

export type Dict = ReturnType<typeof dictionary>;

export const dictionaries: Record<Lang, Dict> = { en: dictionary('en'), fr: dictionary('fr') };
