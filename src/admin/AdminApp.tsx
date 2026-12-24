import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, History, LogOut, Rocket, Undo2 } from 'lucide-react';
import { PREVIEW_KEY } from '../content/preview';
import { api, ApiError } from './api';
import { Fields, Tree, UploadsContext } from './Form';
import { pages } from './schema';

type Files = Record<string, unknown>;
const DRAFT_KEY = 'admin:draft';
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

interface Draft {
  base: string;
  changes: Files;
  /** Uploaded but not yet published: public path -> blob id. */
  uploads: Record<string, string>;
}

export function AdminApp() {
  const [signedOut, setSignedOut] = useState(false);
  const [published, setPublished] = useState<Files | null>(null);
  const [draft, setDraft] = useState<Draft>({ base: '', changes: {}, uploads: {} });
  const [page, setPage] = useState(pages[0].file);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error?: boolean; text: string; details?: string[] } | null>(null);
  const [versions, setVersions] = useState<{ sha: string; message: string; date: string }[] | null>(null);

  const fail = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) return setSignedOut(true);
    setNotice({ error: true, text: (error as Error).message, details: (error as ApiError).details });
  }, []);

  const load = useCallback(async () => {
    try {
      const { base, files } = await api<{ base: string; files: Files }>('content');
      const saved: Draft | null = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
      setPublished(files);
      setSignedOut(false);
      // Drop anything in the saved draft that is already what the site has.
      if (saved) saved.changes = Object.fromEntries(Object.entries(saved.changes).filter(([name, value]) => !same(value, files[name])));
      if (saved && Object.keys(saved.changes).length) {
        setDraft(saved);
        if (saved.base !== base) setNotice({ error: true, text: 'The site changed since this draft was started. If publishing is refused, press Discard and redo the edit.' });
      } else setDraft({ base, changes: {}, uploads: {} });
    } catch (error) {
      fail(error);
    }
  }, [fail]);

  useEffect(() => void load(), [load]);

  // The draft survives a closed tab, so several edits can go out in one publish.
  useEffect(() => {
    if (published) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft, published]);

  const uploads = useMemo(
    () => ({
      preview: (path: string) => (draft.uploads[path] ? `/api/admin/blob?sha=${draft.uploads[path]}` : path),
      add: (path: string, sha: string) => setDraft((d) => ({ ...d, uploads: { ...d.uploads, [path]: sha } })),
    }),
    [draft.uploads],
  );

  if (signedOut) return <Login onDone={load} />;
  if (!published) return <p className="p-10 text-center text-slate-500">{notice?.text ?? 'Loading…'}</p>;

  const files: Files = { ...published, ...draft.changes };
  const changed = Object.keys(draft.changes);
  const current = pages.find((p) => p.file === page)!;

  const edit = (value: unknown) =>
    setDraft((d) => {
      const changes = { ...d.changes };
      if (same(value, published[page])) delete changes[page];
      else changes[page] = value;
      return { ...d, changes };
    });

  function preview() {
    // Files that are not published yet are shown from the upload store.
    let json = JSON.stringify(draft.changes);
    for (const [path, sha] of Object.entries(draft.uploads)) json = json.split(`"${path}"`).join(`"/api/admin/blob?sha=${sha}"`);
    localStorage.setItem(PREVIEW_KEY, json);
    window.open('/?preview', 'portfolio-preview');
  }

  async function publish() {
    setBusy(true);
    setNotice(null);
    try {
      const all = JSON.stringify(draft.changes);
      const used = Object.entries(draft.uploads).filter(([path]) => all.includes(`"${path}"`));
      const { sha } = await api<{ sha: string }>('publish', { base: draft.base, files: draft.changes, uploads: used.map(([path, s]) => ({ path, sha: s })) });
      setPublished(files);
      setDraft((d) => ({ base: sha, changes: {}, uploads: d.uploads }));
      localStorage.removeItem(PREVIEW_KEY);
      setNotice({ text: 'Published. The site is rebuilding and will show the change in 1 to 2 minutes.' });
      watchDeploy(sha);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  function watchDeploy(sha: string, tries = 0) {
    setTimeout(async () => {
      const live = await fetch('/version.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
      if (live?.commit === sha) setNotice({ text: 'Your change is live.' });
      else if (live?.commit && tries < 20) watchDeploy(sha, tries + 1);
    }, 15_000);
  }

  async function restore(sha: string) {
    try {
      const old = await api<{ files: Files }>(`content?ref=${sha}`);
      const changes = Object.fromEntries(Object.entries(old.files).filter(([name, value]) => !same(value, published![name])));
      setDraft((d) => ({ ...d, changes }));
      setVersions(null);
      setNotice({ text: Object.keys(changes).length ? 'Old version loaded as a draft. Check it, then press Publish.' : 'That version is the same as the current one.' });
    } catch (error) {
      fail(error);
    }
  }

  return (
    <UploadsContext.Provider value={uploads}>
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <h1 className="mr-auto font-bold">Portfolio admin</h1>
        <span className="text-sm text-slate-500" role="status">{changed.length ? `Unpublished changes: ${changed.length} page${changed.length > 1 ? 's' : ''}` : 'Everything is published'}</span>
        <button className="btn" onClick={preview} disabled={!changed.length}><Eye size={15} /> Preview</button>
        <button className="btn" disabled={!changed.length} onClick={() => confirm('Throw away all unpublished changes?') && (setDraft({ base: '', changes: {}, uploads: {} }), localStorage.removeItem(DRAFT_KEY), load())}>
          <Undo2 size={15} /> Discard
        </button>
        <button className="btn" onClick={() => (versions ? setVersions(null) : api('history').then((r) => setVersions(r.versions), fail))}><History size={15} /> History</button>
        <button className="btn btn-primary" onClick={publish} disabled={!changed.length || busy}><Rocket size={15} /> {busy ? 'Publishing…' : 'Publish'}</button>
        <button className="btn-icon" title="Sign out" onClick={() => api('logout', {}).then(() => setSignedOut(true), fail)}><LogOut size={17} /></button>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-4 p-4 md:flex-row">
        <nav className="flex shrink-0 flex-wrap gap-1 md:sticky md:top-20 md:w-52 md:flex-col md:self-start" aria-label="Content">
          {pages.map((p) => (
            <button key={p.file} onClick={() => setPage(p.file)} aria-current={p.file === page} className={`cursor-pointer rounded-lg px-3 py-2 text-left text-sm font-medium ${p.file === page ? 'bg-indigo-600 text-white' : 'hover:bg-white'}`}>
              {p.label}
              {draft.changes[p.file] !== undefined && <span aria-label="changed"> •</span>}
            </button>
          ))}
        </nav>

        <main className="min-w-0 flex-1 space-y-4">
          {notice && (
            <div role="alert" className={`rounded-xl border p-3 text-sm ${notice.error ? 'border-red-300 bg-red-50 text-red-800' : 'border-emerald-300 bg-emerald-50 text-emerald-800'}`}>
              {notice.text}
              {notice.details && <ul className="mt-1 list-disc pl-5">{notice.details.map((d) => <li key={d}>{d}</li>)}</ul>}
            </div>
          )}
          {versions && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <h2 className="mb-2 font-semibold">Published versions</h2>
              {!versions.length && <p className="text-slate-500">No history here (history comes from GitHub).</p>}
              {versions.map((v) => (
                <div key={v.sha} className="flex items-center gap-3 border-t border-slate-100 py-1.5">
                  <span className="text-slate-500">{new Date(v.date).toLocaleString()}</span>
                  <span className="min-w-0 flex-1 truncate">{v.message}</span>
                  <button className="btn" onClick={() => restore(v.sha)}>Load</button>
                </div>
              ))}
            </div>
          )}
          <h2 className="text-xl font-bold">{current.label}</h2>
          {current.fields ? (
            <Fields key={page} fields={current.fields} value={files[page] as Record<string, unknown>} onChange={edit} />
          ) : (
            <Tree key={page} value={files[page]} onChange={edit} />
          )}
        </main>
      </div>
    </UploadsContext.Provider>
  );
}

/** Google sends you back with the result after "#". It is read once, then removed from the address bar. */
const returned = new URLSearchParams(location.hash.slice(1));
if (returned.has('access_token') || returned.has('error')) history.replaceState(null, '', location.pathname);
let pending = returned.get('access_token');

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(returned.get('error_description') ?? '');
  const [busy, setBusy] = useState(false);

  const signIn = useCallback(
    (body: object) => {
      setError('');
      setBusy(true);
      api('login', body).then(onDone, (err: Error) => {
        setError(err.message);
        setBusy(false);
      });
    },
    [onDone],
  );

  useEffect(() => {
    if (!pending) return;
    signIn({ token: pending });
    pending = null;
  }, [signIn]);

  return (
    <div className="mx-auto mt-24 w-80 space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-lg font-bold">Portfolio admin</h1>
      <a className="btn btn-primary w-full justify-center" href="/.netlify/identity/authorize?provider=google">
        {busy ? 'Signing in…' : 'Sign in with Google'}
      </a>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {import.meta.env.DEV && (
        <form
          className="space-y-2 border-t border-slate-200 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            signIn({ password });
          }}
        >
          <p className="text-xs text-slate-500">Google does not work on localhost. Local test password:</p>
          <input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Local test password" />
          <button className="btn w-full justify-center">Sign in locally</button>
        </form>
      )}
    </div>
  );
}
