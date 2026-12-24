// Renders a form from the schema. Every component takes a value and reports a new one; nothing mutates.
import { createContext, useContext, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Copy, Plus, Trash2, Upload } from 'lucide-react';
import type { Field } from './schema';
import { uploadFile } from './api';

export interface Uploads {
  /** Address that shows a file now, even one that is not published yet. */
  preview: (path: string) => string;
  add: (path: string, sha: string) => void;
}
export const UploadsContext = createContext<Uploads>({ preview: (p) => p, add: () => {} });

type Obj = Record<string, any>;

const Label = ({ children, hint }: { children: React.ReactNode; hint?: string }) => (
  <div className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">
    {children}
    {hint && <span className="ml-2 font-normal normal-case">{hint}</span>}
  </div>
);

function TextBox({ value, area, onChange, lang }: { value: string; area?: boolean; onChange: (v: string) => void; lang?: string }) {
  const rows = Math.min(14, Math.max(3, Math.ceil(value.length / 60), value.split('\n').length));
  return (
    <label className="flex min-w-0 items-start gap-2">
      {lang && <span className="mt-2 w-6 shrink-0 text-xs font-bold text-slate-400">{lang}</span>}
      {area ? (
        <textarea className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="input" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

const lines = (text: string) => text.split('\n').map((s) => s.trim()).filter(Boolean);

/** One item per line. Keeps its own text so that pressing Enter is not undone while typing. */
function ListBox({ value, onChange, lang }: { value: string[]; onChange: (v: string[]) => void; lang?: string }) {
  const [text, setText] = useState(value.join('\n'));
  if (lines(text).join('\n') !== value.join('\n')) setText(value.join('\n'));
  return (
    <TextBox
      area
      lang={lang}
      value={text}
      onChange={(next) => {
        setText(next);
        onChange(lines(next));
      }}
    />
  );
}

function FileField({ kind, value, onChange }: { kind: 'image' | 'pdf'; value: string; onChange: (v: string) => void }) {
  const uploads = useContext(UploadsContext);
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});

  async function pick(file?: File) {
    if (!file) return;
    setState({ busy: true });
    try {
      const { path, sha } = await uploadFile(file);
      uploads.add(path, sha);
      onChange(path);
      setState({});
    } catch (error) {
      setState({ error: (error as Error).message });
    }
  }

  return (
    <div className="flex items-center gap-3">
      {kind === 'image' && value && <img src={uploads.preview(value)} alt="" className="h-20 w-28 rounded-lg border border-slate-200 bg-slate-200 object-cover object-top" />}
      <div className="min-w-0">
        <label className="btn">
          <Upload size={15} /> {state.busy ? 'Uploading…' : kind === 'pdf' ? 'Upload PDF' : value ? 'Replace image' : 'Upload image'}
          <input type="file" className="sr-only" accept={kind === 'pdf' ? 'application/pdf' : 'image/*'} disabled={state.busy} onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {value && (
          <a className="mt-1 block truncate text-xs text-slate-500 underline" href={uploads.preview(value)} target="_blank" rel="noreferrer">
            {value}
          </a>
        )}
        {state.error && <p className="mt-1 text-sm text-red-600">{state.error}</p>}
      </div>
    </div>
  );
}

/** A new, empty entry for a list: optional fields are left out until they are filled in. */
export function blank(fields: Field[]): Obj {
  const pair = <T,>(v: () => T) => ({ en: v(), fr: v() });
  const out: Obj = {};
  for (const f of fields) {
    if (f.type === 'fixed') out[f.key] = f.value;
    else if ('optional' in f && f.optional) continue;
    else if (f.type === 'select') out[f.key] = f.options[0];
    else if (f.type === 'bool') out[f.key] = false;
    else if (f.type === 'items') out[f.key] = [];
    else if (f.type === 'list') out[f.key] = f.l ? pair(() => []) : [];
    else out[f.key] = (f.type === 'text' || f.type === 'area') && f.l ? pair(() => '') : '';
  }
  return out;
}

export function Fields({ fields, value, onChange }: { fields: Field[]; value: Obj; onChange: (v: Obj) => void }) {
  return (
    <div className="space-y-4">
      {fields.map((field) => (
        <FieldView
          key={field.key}
          field={field}
          value={value[field.key]}
          onChange={(next) => {
            const copy = { ...value };
            // Emptied optional fields are removed rather than saved as "".
            const empty = next === '' || next === false || (next && typeof next === 'object' && next.en === '' && next.fr === '');
            if (empty && 'optional' in field && field.optional) delete copy[field.key];
            else copy[field.key] = next;
            onChange(copy);
          }}
        />
      ))}
    </div>
  );
}

function FieldView({ field, value, onChange }: { field: Field; value: any; onChange: (v: any) => void }) {
  switch (field.type) {
    case 'fixed':
      return null;
    case 'readonly':
      return <p className="text-sm font-semibold text-slate-500">{field.label}: {value}</p>;
    case 'group':
      return (
        <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
          <legend className="px-1 font-semibold">{field.label}</legend>
          <Fields fields={field.fields} value={value} onChange={onChange} />
        </fieldset>
      );
    case 'items':
      return <Items field={field} value={value ?? []} onChange={onChange} />;
    case 'bool':
      return (
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="size-4 accent-indigo-600" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {field.label}
        </label>
      );
    case 'select':
      return (
        <label className="block">
          <Label>{field.label}</Label>
          <select className="input max-w-xs" value={value} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
      );
    case 'image':
    case 'pdf':
      return (
        <div>
          <Label>{field.label}</Label>
          <FileField kind={field.type} value={value ?? ''} onChange={onChange} />
        </div>
      );
    case 'link':
      return (
        <div>
          <Label>{field.label}</Label>
          <TextBox value={value ?? ''} onChange={onChange} />
        </div>
      );
    case 'list':
    case 'text':
    case 'area': {
      const Box = (props: { value: any; lang?: string; set: (v: any) => void }) =>
        field.type === 'list' ? (
          <ListBox value={props.value ?? []} lang={props.lang} onChange={props.set} />
        ) : (
          <TextBox value={props.value ?? ''} lang={props.lang} area={field.type === 'area'} onChange={props.set} />
        );
      const hint = field.type === 'list' ? 'one per line' : field.hint;
      return (
        <div>
          <Label hint={hint}>{field.label}</Label>
          {field.l ? (
            <div className="grid gap-2 lg:grid-cols-2">
              {(['en', 'fr'] as const).map((lang) => (
                // Called as a function, not as <Box/>: a new component type on every render would lose focus.
                <div key={lang}>{Box({ lang: lang.toUpperCase(), value: value?.[lang], set: (v) => onChange({ en: value?.en ?? '', fr: value?.fr ?? '', [lang]: v }) })}</div>
              ))}
            </div>
          ) : (
            Box({ value, set: onChange })
          )}
        </div>
      );
    }
  }
}

const titleOf = (item: Obj, key: string) => {
  const v = item[key];
  return (typeof v === 'string' ? v : v?.en) || 'New entry';
};

// Stable React keys for list entries, so open panels and half-typed text follow an entry when it moves.
const ids = new WeakMap<object, number>();
let nextId = 0;
const idOf = (item: object) => ids.get(item) ?? (ids.set(item, ++nextId), nextId);

function Items({ field, value, onChange }: { field: Extract<Field, { type: 'items' }>; value: Obj[]; onChange: (v: Obj[]) => void }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setOpen((s) => new Set(s.has(id) ? [...s].filter((x) => x !== id) : [...s, id]));

  const move = (from: number, to: number) => {
    const copy = [...value];
    copy.splice(to, 0, ...copy.splice(from, 1));
    onChange(copy);
  };
  const add = (item: Obj, at: number) => {
    const copy = [...value];
    copy.splice(at, 0, item);
    onChange(copy);
    setOpen((s) => new Set([...s, idOf(item)]));
  };
  const update = (index: number, item: Obj) => {
    ids.set(item, idOf(value[index]));
    onChange(value.map((v, i) => (i === index ? item : v)));
  };

  return (
    <div>
      <Label>{field.label}</Label>
      <div className="space-y-2">
        {value.map((item, i) => {
          const id = idOf(item);
          const title = titleOf(item, field.title);
          return (
            <div key={id} className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-sm font-medium" onClick={() => toggle(id)} aria-expanded={open.has(id)}>
                  <ChevronRight size={16} className={open.has(id) ? 'rotate-90' : ''} />
                  <span className="truncate">{title}</span>
                  {item.visible === false && <span className="rounded bg-slate-200 px-1.5 text-xs">hidden</span>}
                </button>
                <button type="button" className="btn-icon" title="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={15} /></button>
                <button type="button" className="btn-icon" title="Move down" disabled={i === value.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={15} /></button>
                {!field.locked && (
                  <>
                    <button type="button" className="btn-icon" title="Duplicate" onClick={() => add(structuredClone(item), i + 1)}><Copy size={15} /></button>
                    <button type="button" className="btn-icon" title="Delete" onClick={() => confirm(`Delete “${title}”?`) && onChange(value.filter((_, x) => x !== i))}><Trash2 size={15} /></button>
                  </>
                )}
              </div>
              {open.has(id) && (
                <div className="border-t border-slate-200 bg-slate-50 p-4">
                  <Fields fields={field.fields} value={item} onChange={(next) => update(i, next)} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!field.locked && (
        // New jobs and projects go first, because the newest is normally shown first.
        <button type="button" className="btn mt-2" onClick={() => add(blank(field.fields), field.key === 'points' ? value.length : 0)}>
          <Plus size={15} /> Add
        </button>
      )}
    </div>
  );
}

/** The interface texts: whatever shape the file has, every { en, fr } pair gets two boxes. */
export function Tree({ value, onChange, name }: { value: any; onChange: (v: any) => void; name?: string }) {
  const label = name?.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  const isPair = value && typeof value === 'object' && 'en' in value && 'fr' in value;
  if (isPair) {
    const isList = Array.isArray(value.en);
    return (
      <div>
        {label && <Label>{label}</Label>}
        <div className="grid gap-2 lg:grid-cols-2">
          {(['en', 'fr'] as const).map((lang) =>
            isList ? (
              <ListBox key={lang} lang={lang.toUpperCase()} value={value[lang]} onChange={(v) => onChange({ ...value, [lang]: v })} />
            ) : (
              <TextBox key={lang} lang={lang.toUpperCase()} area={value.en.length > 60} value={value[lang]} onChange={(v) => onChange({ ...value, [lang]: v })} />
            ),
          )}
        </div>
      </div>
    );
  }
  const entries: [string, any][] = Object.entries(value);
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      {label && <legend className="px-1 font-semibold capitalize">{label}</legend>}
      {entries.map(([key, child]) => (
        <Tree
          key={key}
          name={Array.isArray(value) ? `#${Number(key) + 1}` : key}
          value={child}
          onChange={(next) => onChange(Array.isArray(value) ? value.map((v, i) => (String(i) === key ? next : v)) : { ...value, [key]: next })}
        />
      ))}
    </fieldset>
  );
}
