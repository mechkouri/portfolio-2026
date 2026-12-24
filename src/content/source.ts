// The content "database": JSON files in /content, edited from /admin (every publish is a Git commit).
// They are bundled at build time, so visitors never wait for an API.
import automation from '../../content/automation.json';
import education from '../../content/education.json';
import experience from '../../content/experience.json';
import hero from '../../content/hero.json';
import ui from '../../content/interface.json';
import projects from '../../content/projects.json';
import services from '../../content/services.json';
import settings from '../../content/settings.json';
import skills from '../../content/skills.json';
import type { Lang } from '../i18n/ui';
import { PREVIEW_KEY } from './preview';

export const bundled = { settings, interface: ui, hero, experience, projects, services, automation, skills, education };
export type ContentFiles = typeof bundled;

/** "/?preview" shows the draft the admin saved in this browser. Visitors never have one. */
function draft(): ContentFiles | null {
  if (typeof location === 'undefined' || !new URLSearchParams(location.search).has('preview')) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(PREVIEW_KEY) ?? 'null');
    return saved ? { ...bundled, ...saved } : null;
  } catch {
    return null;
  }
}

export const files: ContentFiles = draft() ?? bundled;

/** Every { en, fr } pair in the files collapses to the chosen language; everything else is left as it is. */
export type Localized<T> = T extends { en: infer V; fr: unknown }
  ? V
  : T extends (infer U)[]
    ? Localized<U>[]
    : T extends object
      ? { [K in keyof T]: Localized<T[K]> }
      : T;

export function localize<T>(value: T, lang: Lang): Localized<T> {
  if (Array.isArray(value)) return value.map((item) => localize(item, lang)) as Localized<T>;
  if (!value || typeof value !== 'object') return value as Localized<T>;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 2 && 'en' in record && 'fr' in record) return record[lang] as Localized<T>;
  return Object.fromEntries(keys.map((key) => [key, localize(record[key], lang)])) as Localized<T>;
}
