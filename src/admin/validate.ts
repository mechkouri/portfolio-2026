import { pages, type Field } from './schema';

const LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/))\S*$/i;
const IMAGE = /^\/images\/[\w\-./]+\.(webp|png|jpe?g)$/i;
const PDF = /^\/cv\/[\w\-.]+\.pdf$/i;

type Json = unknown;
const isObject = (v: Json): v is Record<string, Json> => !!v && typeof v === 'object' && !Array.isArray(v);
const isPair = (v: Json): v is { en: Json; fr: Json } => isObject(v) && Object.keys(v).length === 2 && 'en' in v && 'fr' in v;
const isStrings = (v: Json) => Array.isArray(v) && v.length <= 100 && v.every((s) => typeof s === 'string' && s.trim() !== '' && s.length <= 500);

function check(field: Field, value: Json, path: string, errors: string[]) {
  const bad = (why: string) => errors.push(`${path}: ${why}`);
  if (field.type === 'group') return checkFields(field.fields, value, path, errors);
  if (field.type === 'items') {
    if (value === undefined && field.key === 'points') return;
    if (!Array.isArray(value) || value.length > 200) return bad('must be a list');
    return value.forEach((item, i) => checkFields(field.fields, item, `${path} #${i + 1}`, errors));
  }
  if (value === undefined) {
    if (!('optional' in field && field.optional)) bad('is required');
    return;
  }
  if (field.type === 'bool') return typeof value === 'boolean' ? undefined : bad('must be yes or no');
  if (field.type === 'list') {
    if (field.l) return isPair(value) && isStrings(value.en) && isStrings(value.fr) ? undefined : bad('needs an English and a French list');
    return isStrings(value) ? undefined : bad('must be a list of texts');
  }
  if ((field.type === 'text' || field.type === 'area') && field.l) {
    if (!isPair(value)) return bad('needs English and French');
    for (const lang of ['en', 'fr'] as const) checkString(field, value[lang], `${path} (${lang.toUpperCase()})`, errors);
    return;
  }
  checkString(field, value, path, errors);
}

function checkString(field: Field, value: Json, path: string, errors: string[]) {
  const bad = (why: string) => errors.push(`${path}: ${why}`);
  if (typeof value !== 'string' || !value.trim()) return bad('cannot be empty');
  const max = ('max' in field && field.max) || 3000;
  if (value.length > max) return bad(`is longer than ${max} characters`);
  if (field.type === 'link' && !LINK.test(value)) bad('must start with https://, mailto:, tel: or /');
  if (field.type === 'image' && !IMAGE.test(value)) bad('is not an image from this site');
  if (field.type === 'pdf' && !PDF.test(value)) bad('is not a PDF from this site');
  if (field.type === 'select' && !field.options.includes(value)) bad('is not one of the choices');
}

function checkFields(fields: Field[], value: Json, path: string, errors: string[]) {
  if (!isObject(value)) return errors.push(`${path}: is missing`);
  const known = new Set(fields.map((f) => f.key));
  for (const key of Object.keys(value)) if (!known.has(key)) errors.push(`${path}: unknown field "${key}"`);
  for (const field of fields) check(field, value[field.key], `${path} › ${'label' in field ? field.label : field.key}`, errors);
}

/** Interface texts: same keys as the reference, and "{name}"-style placeholders must survive the edit. */
function checkShape(reference: Json, value: Json, path: string, errors: string[]) {
  if (typeof reference === 'string') {
    if (typeof value !== 'string' || !value.trim() || value.length > 3000) return errors.push(`${path}: cannot be empty`);
    for (const token of reference.match(/\{\w+\}/g) ?? []) if (!value.includes(token)) errors.push(`${path}: keep ${token} in the text`);
    return;
  }
  if (Array.isArray(reference)) {
    if (!Array.isArray(value) || !value.length || value.length > 30) return errors.push(`${path}: must be a list`);
    return value.forEach((item, i) => checkShape(reference[Math.min(i, reference.length - 1)], item, `${path} #${i + 1}`, errors));
  }
  const ref = reference as Record<string, Json>;
  if (!isObject(value) || Object.keys(value).sort().join() !== Object.keys(ref).sort().join()) return errors.push(`${path}: has missing or extra entries`);
  for (const key of Object.keys(ref)) checkShape(ref[key], value[key], `${path} › ${key}`, errors);
}

export function validateFile(file: string, value: Json, reference: Json): string[] {
  const page = pages.find((p) => p.file === file);
  if (!page) return [`${file}: not an editable file`];
  const errors: string[] = [];
  if (page.fields) checkFields(page.fields, value, page.label, errors);
  else checkShape(reference, value, page.label, errors);
  if (file === 'settings' && !errors.length) {
    // The page components depend on these ids: they can be reordered or hidden, never added or removed.
    const ids = (v: Json) => (v as { sections: { id: string }[] }).sections.map((s) => s.id).sort().join();
    if (ids(value) !== ids(reference)) errors.push('Page sections: a section is missing or duplicated');
    if (!(value as { sections: { visible: boolean }[] }).sections.some((s) => s.visible)) errors.push('Page sections: show at least one');
  }
  return errors;
}
