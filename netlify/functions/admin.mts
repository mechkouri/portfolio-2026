// Private editor API for /admin.
//
// Environment variables (Netlify > Project configuration > Environment variables):
//   ADMIN_PASSWORD_HASH   required. Create it with: npm run admin:setup
//   ADMIN_SESSION_SECRET  required. Printed by the same command.
//   GITHUB_TOKEN          required. Fine-grained token: this repository only, Contents read and write.
//   GITHUB_REPO           optional. Default: mechkouri/portfolio-2026
//   GITHUB_BRANCH         optional. Default: main
import type { Config, Context } from '@netlify/functions';
import { createAdminHandler } from '../lib/admin/handler.mts';
import { githubStore } from '../lib/admin/store.mts';

const env = (name: string): string | undefined => (globalThis as any).Netlify?.env.get(name) ?? process.env[name];

const handle = createAdminHandler(() => {
  const token = env('GITHUB_TOKEN');
  return {
    passwordHash: env('ADMIN_PASSWORD_HASH'),
    secret: env('ADMIN_SESSION_SECRET'),
    store: token ? githubStore({ token, repo: env('GITHUB_REPO') || 'mechkouri/portfolio-2026', branch: env('GITHUB_BRANCH') || 'main' }) : undefined,
  };
});

export default (req: Request, context: Context) => handle(req, context.ip);

export const config: Config = {
  path: '/api/admin/*',
  rateLimit: { action: 'rate_limit', windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
