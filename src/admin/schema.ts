// One description of the content, used twice: the admin builds its forms from it and the server validates with it.
import { icons } from '../content/icons';

type TextField = { type: 'text' | 'area'; key: string; label: string; l?: boolean; optional?: boolean; max?: number; hint?: string };

export type Field =
  | TextField
  | { type: 'link'; key: string; label: string; optional?: boolean }
  | { type: 'image'; key: string; label: string; optional?: boolean }
  | { type: 'pdf'; key: string; label: string }
  | { type: 'list'; key: string; label: string; l?: boolean }
  | { type: 'bool'; key: string; label: string; optional?: boolean }
  | { type: 'select'; key: string; label: string; options: string[] }
  | { type: 'fixed'; key: string; value: string } // carried along, not shown
  | { type: 'readonly'; key: string; label: string }
  | { type: 'group'; key: string; label: string; fields: Field[] }
  | { type: 'items'; key: string; label: string; fields: Field[]; title: string; locked?: boolean };

export interface Page {
  file: string;
  label: string;
  /** `tree` pages (interface texts) have no field list: the shape of the current file is the rule. */
  fields?: Field[];
}

const text = (key: string, label: string, extra: Partial<TextField> = {}): Field => ({ type: 'text', key, label, ...extra });
const loc = (key: string, label: string, extra: Partial<TextField> = {}): Field => text(key, label, { l: true, ...extra });
const area = (key: string, label: string): Field => ({ type: 'area', key, label, l: true });
const list = (key: string, label: string, l = false): Field => ({ type: 'list', key, label, l });
const icon: Field = { type: 'select', key: 'icon', label: 'Icon', options: Object.keys(icons) };
const accent: Field = { type: 'fixed', key: 'accent', value: 'indigo' };

const timelineFields = (withPoints: boolean): Field[] => [
  loc('role', withPoints ? 'Job title' : 'Diploma'),
  loc('org', withPoints ? 'Company' : 'School'),
  loc('period', 'Period'),
  loc('place', 'Place', { optional: true }),
  text('badge', 'Short badge (shown without a logo)', { max: 6 }),
  { type: 'image', key: 'logo', label: 'Logo', optional: true },
  { type: 'bool', key: 'logoDark', label: 'Logo needs a dark background', optional: true },
  { type: 'bool', key: 'current', label: 'Current position', optional: true },
  loc('note', 'Note', { optional: true }),
  accent,
  ...(withPoints
    ? [{ type: 'items', key: 'points', label: 'What you did', title: 'text', fields: [area('text', 'Point'), list('tech', 'Technologies under this point')] } as Field]
    : []),
];

export const pages: Page[] = [
  {
    file: 'settings',
    label: 'Profile & site',
    fields: [
      {
        type: 'group', key: 'site', label: 'Profile and contact',
        fields: [
          text('name', 'Name'), loc('role', 'Role'), loc('positioning', 'Positioning line'), loc('tagline', 'Tagline'),
          loc('location', 'Location'), text('timezone', 'Timezone'), text('email', 'Email'), text('phone', 'Phone (as shown)'),
          { type: 'link', key: 'phoneHref', label: 'Phone link (tel:+212…)' }, { type: 'link', key: 'github', label: 'GitHub' },
          { type: 'link', key: 'linkedin', label: 'LinkedIn' }, { type: 'link', key: 'portfolio', label: 'Site address' },
        ],
      },
      {
        type: 'group', key: 'images', label: 'Images',
        fields: [
          { type: 'image', key: 'logo', label: 'Logo' }, { type: 'image', key: 'portraitStudio', label: 'Portrait (hero and badge)' },
          { type: 'image', key: 'portraitOffice', label: 'Portrait (about)' },
        ],
      },
      {
        type: 'group', key: 'cv', label: 'Resume / CV to download',
        fields: [{ type: 'pdf', key: 'en', label: 'English resume (PDF)' }, { type: 'pdf', key: 'fr', label: 'French CV (PDF)' }],
      },
      { type: 'area', key: 'chatbotFacts', label: 'Extra facts for the chatbot', max: 20000, hint: 'Only true information. Update it when you change your CV.' },
      loc('homeLabel', 'Menu label for the top of the page'),
      {
        type: 'items', key: 'sections', label: 'Page sections (order, names, visibility)', title: 'eyebrow', locked: true,
        fields: [
          { type: 'readonly', key: 'id', label: 'Section' }, { type: 'bool', key: 'visible', label: 'Show this section' },
          loc('eyebrow', 'Section title'), loc('nav', 'Menu label (empty = not in the menu)', { optional: true }),
        ],
      },
    ],
  },
  {
    file: 'hero',
    label: 'Top of page',
    fields: [
      list('highlights', 'Highlights', true), list('stack', 'Core stack'), list('tags', 'Technology tags'),
      { type: 'items', key: 'introFacts', label: 'Key facts', title: 'title', fields: [loc('title', 'Big text'), loc('label', 'Small text'), { type: 'fixed', key: 'color', value: 'text-indigo-600' }] },
    ],
  },
  { file: 'experience', label: 'Experience', fields: [{ type: 'items', key: 'items', label: 'Jobs', title: 'org', fields: timelineFields(true) }] },
  {
    file: 'projects',
    label: 'Projects',
    fields: [
      {
        type: 'items', key: 'items', label: 'Projects', title: 'title',
        fields: [
          loc('title', 'Title'), loc('category', 'Category'), area('description', 'Description'), list('tags', 'Technologies', true),
          text('label', 'Text in the browser bar'), { type: 'link', key: 'url', label: 'Website address', optional: true },
          { type: 'image', key: 'image', label: 'Screenshot' }, loc('imageAlt', 'Image description (accessibility and SEO)'),
          { type: 'select', key: 'siteIcon', label: 'Browser bar icon', options: ['globe', 'shield', 'code', 'cart'] }, accent,
        ],
      },
    ],
  },
  {
    file: 'services',
    label: 'What I do',
    fields: [{ type: 'items', key: 'items', label: 'Services', title: 'title', fields: [loc('title', 'Title'), loc('kicker', 'Small label'), area('description', 'Description'), list('tech', 'Technologies', true), icon, accent] }],
  },
  {
    file: 'skills',
    label: 'Skills',
    fields: [{ type: 'items', key: 'items', label: 'Skill groups', title: 'title', fields: [loc('title', 'Group name'), list('items', 'Skills', true), icon, accent] }],
  },
  {
    file: 'automation',
    label: 'Automation',
    fields: [
      { type: 'items', key: 'pipeline', label: 'Pipeline steps', title: 'title', fields: [loc('title', 'Title'), loc('detail', 'Detail'), icon, accent] },
      { type: 'items', key: 'workflows', label: 'Example workflows', title: 'title', fields: [loc('title', 'Title'), loc('badge', 'Badge'), list('steps', 'Steps', true), area('note', 'Note'), accent] },
    ],
  },
  { file: 'education', label: 'Education', fields: [{ type: 'items', key: 'items', label: 'Diplomas', title: 'role', fields: timelineFields(false) }] },
  { file: 'interface', label: 'All other texts & SEO' },
];
