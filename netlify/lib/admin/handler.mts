// The admin API. All routes are under /api/admin/ and, except login, need a session cookie.
// You sign in with Google through Netlify Identity; only one email address is let in.
import { createHash } from 'node:crypto';
import interfaceReference from '../../../content/interface.json';
import settingsReference from '../../../content/settings.json';
import { validateFile } from '../../../src/admin/validate';
import { createSession, hasSession, sessionCookie, verifyPassword } from './auth.mts';
import { Conflict, FILES, type FileName, type Files, type Store, type Upload } from './store.mts';

export interface AdminConfig {
  secret?: string;
  store?: Store;
  /** The only account allowed in. */
  email?: string;
  /** Asks Netlify Identity who a Google sign-in token belongs to. */
  identify?: (token: string, origin: string) => Promise<{ email?: string; confirmed_at?: string } | null>;
  /** Local development only, where Google sign-in cannot run. */
  devPasswordHash?: string;
}

const MAX_FILE = 3 * 1024 * 1024;
const MAX_BODY = 4.5 * 1024 * 1024;
const SHA = /^[0-9a-f]{40}$/;
const UPLOAD_PATH = /^\/(images\/uploads\/[a-z0-9-]+\.(webp|png|jpg)|cv\/[A-Za-z0-9-]+\.pdf)$/;

const reply = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });

/** The file type is read from its first bytes; the name the browser sends is never trusted. */
export function sniff(data: Buffer): 'webp' | 'png' | 'jpg' | 'pdf' | null {
  if (data.subarray(0, 4).toString() === 'RIFF' && data.subarray(8, 12).toString() === 'WEBP') return 'webp';
  if (data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'png';
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg';
  if (data.subarray(0, 5).toString() === '%PDF-') return 'pdf';
  return null;
}

function sameHost(origin: string | null, host: string): boolean {
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}

const slug = (name: string) => name.replace(/\.[^.]*$/, '').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'file';

export function createAdminHandler(config: () => AdminConfig, now: () => number = Date.now) {
  const attempts = new Map<string, number[]>();

  return async function handle(req: Request, ip = 'unknown'): Promise<Response> {
    const url = new URL(req.url);
    const route = `${req.method} ${url.pathname.replace(/^\/api\/admin\/?/, '')}`;
    const { secret, store, email, identify, devPasswordHash } = config();
    if (!secret || !email) return reply(503, { error: 'Admin is not set up yet: ADMIN_SESSION_SECRET is missing in Netlify.' });

    let body: any;
    if (req.method === 'POST') {
      // Browsers send Origin on every POST; this stops other sites from acting with your cookie.
      if (!sameHost(req.headers.get('origin'), url.host)) return reply(403, { error: 'Forbidden' });
      if (!req.headers.get('content-type')?.startsWith('application/json')) return reply(415, { error: 'JSON only' });
      const raw = await req.text();
      if (raw.length > MAX_BODY) return reply(413, { error: 'Too large' });
      try {
        body = JSON.parse(raw);
      } catch {
        return reply(400, { error: 'Invalid JSON' });
      }
    }

    if (route === 'POST login') {
      const recent = (attempts.get(ip) ?? []).filter((at) => now() - at < 15 * 60_000);
      if (recent.length >= 5) return reply(429, { error: 'Too many attempts. Wait 15 minutes.' });
      const refuse = (status: number, error: string) => {
        if (attempts.size > 1000) attempts.clear();
        attempts.set(ip, [...recent, now()]);
        return reply(status, { error });
      };
      if (typeof body?.token === 'string' && body.token.length < 4000 && identify) {
        const user = await identify(body.token, url.origin).catch(() => null);
        if (!user) return refuse(401, 'Google sign-in failed. Try again.');
        // Identity only confirms an address after Google (or its own email link) has proved it.
        if (user.email?.toLowerCase() !== email.toLowerCase() || !user.confirmed_at) return refuse(403, 'This Google account is not allowed here.');
      } else if (!devPasswordHash || typeof body?.password !== 'string' || !verifyPassword(body.password, devPasswordHash)) {
        return refuse(401, 'Sign-in failed');
      }
      attempts.delete(ip);
      return reply(200, { ok: true }, { 'Set-Cookie': sessionCookie(req, createSession(secret, email, now())) });
    }
    if (route === 'POST logout') return reply(200, { ok: true }, { 'Set-Cookie': sessionCookie(req, '', 0) });
    if (!hasSession(req, secret, email, now())) return reply(401, { error: 'Please sign in' });
    if (!store) return reply(503, { error: 'GITHUB_TOKEN is missing in Netlify.' });

    try {
      if (route === 'GET content') {
        const ref = url.searchParams.get('ref') ?? undefined;
        if (ref && !SHA.test(ref)) return reply(400, { error: 'Bad version' });
        return reply(200, await store.read(ref));
      }
      if (route === 'GET history') return reply(200, { versions: await store.history() });
      if (route === 'GET blob') {
        const sha = url.searchParams.get('sha') ?? '';
        if (!SHA.test(sha)) return reply(400, { error: 'Bad file' });
        const data = await store.getBlob(sha);
        const kind = sniff(data);
        if (!kind) return reply(404, { error: 'Not found' });
        const type = kind === 'pdf' ? 'application/pdf' : `image/${kind === 'jpg' ? 'jpeg' : kind}`;
        return new Response(new Uint8Array(data), { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
      }
      if (route === 'POST upload') {
        if (typeof body?.data !== 'string' || typeof body?.name !== 'string') return reply(400, { error: 'No file' });
        const data = Buffer.from(body.data, 'base64');
        const kind = sniff(data);
        if (!kind) return reply(415, { error: 'Only WebP, PNG, JPEG or PDF files' });
        if (data.length > MAX_FILE) return reply(413, { error: 'The file is larger than 3 MB' });
        const sha = await store.putBlob(data.toString('base64'));
        const id = createHash('sha256').update(data).digest('hex').slice(0, 8);
        const path = kind === 'pdf' ? `/cv/${slug(body.name)}-${id}.pdf` : `/images/uploads/${slug(body.name).toLowerCase()}-${id}.${kind}`;
        return reply(200, { path, sha });
      }
      if (route === 'POST publish') {
        const files = body?.files as Files;
        const uploads = (body?.uploads ?? []) as Upload[];
        if (!SHA.test(body?.base ?? '') || !files || typeof files !== 'object' || !Object.keys(files).length) return reply(400, { error: 'Nothing to publish' });
        if (!Array.isArray(uploads) || uploads.length > 30 || uploads.some((u) => !UPLOAD_PATH.test(u?.path ?? '') || !SHA.test(u?.sha ?? ''))) return reply(400, { error: 'Bad upload' });
        const references: Partial<Record<FileName, unknown>> = { interface: interfaceReference, settings: settingsReference };
        const errors = Object.entries(files).flatMap(([name, value]) =>
          (FILES as readonly string[]).includes(name) ? validateFile(name, value, references[name as FileName]) : [`${name}: not editable`],
        );
        if (errors.length) return reply(422, { error: 'Please fix these first', details: errors.slice(0, 20) });
        const message = `content: update ${Object.keys(files).join(', ')} from the admin`;
        return reply(200, { sha: await store.publish({ base: body.base, files, uploads, message }) });
      }
      return reply(404, { error: 'Not found' });
    } catch (error) {
      if (error instanceof Conflict) return reply(409, { error: 'The content changed somewhere else. Reload the admin, then redo your edit.' });
      console.error('Admin API', (error as Error).message);
      return reply(502, { error: `Could not reach the content store (${(error as Error).message})` });
    }
  };
}
