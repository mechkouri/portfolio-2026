import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

let vite, createAdminHandler, githubStore, Conflict, validateFile, FILES;
const load = (name) => JSON.parse(readFileSync(`content/${name}.json`, 'utf8'));

before(async () => {
  vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  ({ createAdminHandler } = await vite.ssrLoadModule('/netlify/lib/admin/handler.mts'));
  ({ githubStore, Conflict, FILES } = await vite.ssrLoadModule('/netlify/lib/admin/store.mts'));
  ({ validateFile } = await vite.ssrLoadModule('/src/admin/validate.ts'));
});
after(() => vite.close());

const BASE = 'a'.repeat(40);
const published = [];
const store = {
  read: async () => ({ base: BASE, files: {} }),
  putBlob: async () => 'b'.repeat(40),
  publish: async (change) => (published.push(change), 'c'.repeat(40)),
  history: async () => [],
};
const OWNER = 'owner@example.com';
// Stands in for Netlify Identity: which user each token belongs to.
const users = {
  owner: { email: OWNER, confirmed_at: '2026-01-01' },
  stranger: { email: 'someone@example.com', confirmed_at: '2026-01-01' },
  unconfirmed: { email: OWNER },
};
const app = () => createAdminHandler(() => ({ secret: 'test-secret', email: OWNER, identify: async (t) => users[t] ?? null, store }));
const call = (handle, route, { body, cookie, origin = 'https://site.test' } = {}) =>
  handle(
    new Request(`https://site.test/api/admin/${route}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: origin }), ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    '1.2.3.4',
  );
const signIn = async (handle) => (await call(handle, 'login', { body: { token: 'owner' } })).headers.get('set-cookie').split(';')[0];

test('the content shipped with the site passes its own validation', () => {
  for (const name of FILES) assert.deepEqual(validateFile(name, load(name), load(name)), [], name);
});

test('is closed until configured and until signed in', async () => {
  assert.equal((await call(createAdminHandler(() => ({})), 'content')).status, 503);
  const handle = app();
  assert.equal((await call(handle, 'content')).status, 401);
  assert.equal((await call(handle, 'publish', { body: {} })).status, 401);
  assert.equal((await call(handle, 'content', { cookie: `admin_session=${Date.now() + 1e6}.forged` })).status, 401);
});

test('only the owner gets a locked-down session cookie', async () => {
  const handle = app();
  const ok = await call(handle, 'login', { body: { token: 'owner' } });
  assert.match(ok.headers.get('set-cookie'), /HttpOnly; SameSite=Strict.*Secure/);
  assert.equal((await call(handle, 'content', { cookie: ok.headers.get('set-cookie').split(';')[0] })).status, 200);
  assert.equal((await call(handle, 'login', { body: { token: 'stranger' } })).status, 403);
  assert.equal((await call(handle, 'login', { body: { token: 'unconfirmed' } })).status, 403);
  assert.equal((await call(handle, 'login', { body: { token: 'forged' } })).status, 401);
  // Passwords are a local-development feature only: without one configured, none works.
  assert.equal((await call(handle, 'login', { body: { password: 'anything' } })).status, 401);
  assert.equal((await call(handle, 'login', { body: {} })).status, 401);
  assert.equal((await call(handle, 'login', { body: { token: 'owner' } })).status, 429);
});

test('refuses requests from another site', async () => {
  const res = await call(app(), 'login', { body: { token: 'owner' }, origin: 'https://evil.test' });
  assert.equal(res.status, 403);
});

test('publish rejects bad content and unknown paths, accepts good content', async () => {
  const handle = app();
  const cookie = await signIn(handle);
  const publish = (files, uploads = []) => call(handle, 'publish', { cookie, body: { base: BASE, files, uploads } });

  const script = load('projects');
  script.items[0].url = 'javascript:alert(1)';
  assert.equal((await publish({ projects: script })).status, 422);
  const empty = load('experience');
  empty.items[0].role.fr = '';
  assert.equal((await publish({ experience: empty })).status, 422);
  const lost = load('interface');
  lost.footer.tagline.en = 'No place here';
  assert.equal((await publish({ interface: lost })).status, 422);
  assert.equal((await publish({ '../netlify': {} })).status, 422);
  assert.equal((await publish({ projects: load('projects') }, [{ path: '/images/../../x.webp', sha: BASE }])).status, 400);
  assert.equal(published.length, 0);
  assert.equal((await publish({ projects: load('projects') })).status, 200);
  assert.equal(published.length, 1);
});

test('uploads are checked by their bytes', async () => {
  const handle = app();
  const cookie = await signIn(handle);
  const upload = (name, bytes) => call(handle, 'upload', { cookie, body: { name, data: Buffer.from(bytes).toString('base64') } });
  assert.equal((await upload('x.png', '<svg onload=alert(1)>')).status, 415);
  const res = await upload('My Photo!.exe', 'RIFF0000WEBPxxxx');
  assert.match((await res.json()).path, /^\/images\/uploads\/my-photo-[0-9a-f]{8}\.webp$/);
});

test('GitHub publish makes one commit and refuses to overwrite newer content', async () => {
  const calls = [];
  const shas = { base: 'blob1', head: 'blob1' };
  const fetcher = async (url, init) => {
    const path = url.split('/repos/o/r')[1];
    calls.push(`${init.method} ${path}`);
    const body = path.startsWith('/git/ref/') ? { object: { sha: 'head' } }
      : path.startsWith('/contents/content') ? [{ name: 'hero.json', sha: shas[path.split('ref=')[1]] }]
      : path.startsWith('/git/commits/') ? { tree: { sha: 't0' } }
      : { sha: 'new' };
    return new Response(JSON.stringify(body));
  };
  const github = githubStore({ token: 'x', repo: 'o/r', branch: 'main', fetcher });
  const change = { base: 'base', files: { hero: {} }, uploads: [], message: 'm' };

  assert.equal(await github.publish(change), 'new');
  assert.equal(calls.filter((c) => c === 'POST /git/commits').length, 1);
  assert.equal(calls.at(-1), 'PATCH /git/refs/heads/main');

  shas.head = 'blob2';
  await assert.rejects(github.publish(change), Conflict);
});
