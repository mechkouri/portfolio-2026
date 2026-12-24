// Private editor API for /admin.
//
// Sign-in is Google, through Netlify Identity (Project configuration > Identity: enabled, registration
// "Invite only", Google added as an external provider, and your address invited).
//
// Environment variables (Netlify > Project configuration > Environment variables):
//   ADMIN_SESSION_SECRET  required. A long random text that signs the session cookie.
//   GITHUB_TOKEN          required. Fine-grained token: this repository only, Contents read and write.
//   ADMIN_EMAIL           optional. The only account allowed. Default: saidmechkouri@gmail.com
//   GITHUB_REPO           optional. Default: mechkouri/portfolio-2026
//   GITHUB_BRANCH         optional. Default: main
import type { Config, Context } from '@netlify/functions';
import { createAdminHandler } from '../lib/admin/handler.mts';
import { githubStore } from '../lib/admin/store.mts';

const env = (name: string): string | undefined => (globalThis as any).Netlify?.env.get(name) ?? process.env[name];

/** Netlify Identity checks the token itself; a forged or expired one gets no user back. */
async function identify(token: string, origin: string) {
  const res = await fetch(`${origin}/.netlify/identity/user`, { headers: { Authorization: `Bearer ${token}` } });
  return res.ok ? res.json() : null;
}

const handle = createAdminHandler(() => {
  const token = env('GITHUB_TOKEN');
  return {
    secret: env('ADMIN_SESSION_SECRET'),
    email: env('ADMIN_EMAIL') || 'saidmechkouri@gmail.com',
    identify,
    store: token ? githubStore({ token, repo: env('GITHUB_REPO') || 'mechkouri/portfolio-2026', branch: env('GITHUB_BRANCH') || 'main' }) : undefined,
  };
});

export default (req: Request, context: Context) => handle(req, context.ip);

export const config: Config = {
  path: '/api/admin/*',
  rateLimit: { action: 'rate_limit', windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
