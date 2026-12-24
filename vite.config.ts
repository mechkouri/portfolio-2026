import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Puts the SEO title and descriptions from content/interface.json into index.html. */
function seoFromContent(): Plugin {
  return {
    name: 'seo-from-content',
    transformIndexHtml(html, ctx) {
      if (ctx.path.startsWith('/admin')) return html;
      const { meta } = JSON.parse(readFileSync(resolve('content/interface.json'), 'utf8'));
      const safe = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      const tag = (source: string, attribute: string, value: string) =>
        source.replace(new RegExp(`(<meta\\s+${attribute}\\s+content=")[^"]*(")`), (_, a, b) => a + safe(value) + b);
      let out = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${safe(meta.title.en)}</title>`);
      out = tag(out, 'name="description"', meta.description.en);
      out = tag(out, 'property="og:title"', meta.ogTitle.en);
      return tag(out, 'property="og:description"', meta.ogDescription.en);
    },
  };
}

/** Lets the admin see which commit is live. COMMIT_REF is set by Netlify during a build. */
function versionFile(): Plugin {
  return {
    name: 'version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ commit: (globalThis as any).process.env.COMMIT_REF ?? '' }) });
    },
  };
}

/** Local dev only: the admin API working on your own files. Google sign-in cannot run here; the password is "local-admin-test". */
function adminApi(): Plugin {
  return {
    name: 'local-admin-api',
    apply: 'serve',
    configureServer(server) {
      let handle: ((req: Request, ip?: string) => Promise<Response>) | undefined;
      server.middlewares.use(async (req: any, res: any, next: () => void) => {
        if (!req.url?.startsWith('/api/admin/')) return next();
        try {
          if (!handle) {
            const { createAdminHandler } = await server.ssrLoadModule('/netlify/lib/admin/handler.mts');
            const { localStore } = await server.ssrLoadModule('/netlify/lib/admin/store-local.mts');
            const { hashPassword } = await server.ssrLoadModule('/netlify/lib/admin/auth.mts');
            const devPasswordHash = hashPassword('local-admin-test');
            const store = localStore(server.config.root);
            handle = createAdminHandler(() => ({ devPasswordHash, secret: 'local-development-only', email: 'local', store }));
          }
          const chunks: any[] = [];
          for await (const chunk of req) chunks.push(chunk);
          const response = await handle!(
            new Request(`http://${req.headers.host}${req.url}`, {
              method: req.method,
              headers: req.headers,
              body: req.method === 'POST' ? (globalThis as any).Buffer.concat(chunks) : undefined,
            }),
          );
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(new Uint8Array(await response.arrayBuffer()));
        } catch (error) {
          server.config.logger.error(`/api/admin: ${(error as Error).message}`);
          if (!res.headersSent) res.writeHead(500);
          res.end();
        }
      });
    },
  };
}

/** Local dev only: serves /api/chat with the real function, reading OPENROUTER_* from .env. */
function chatApi(): Plugin {
  return {
    name: 'local-chat-api',
    apply: 'serve',
    configureServer(server) {
      const g = globalThis as any;
      // loadEnv lets process.env win over the file, even when empty. A restart stays in the same process, so
      // forget empty values and the ones copied last time, or an edited .env would never be picked up.
      const copied: Set<string> = (g.__chatEnvKeys ??= new Set());
      for (const key of Object.keys(g.process.env)) {
        if (key.startsWith('OPENROUTER_') && (copied.has(key) || !g.process.env[key])) delete g.process.env[key];
      }
      copied.clear();
      const env = loadEnv(server.config.mode, server.config.root, 'OPENROUTER_');
      for (const [key, value] of Object.entries(env)) {
        if (!value || g.process.env[key]) continue;
        g.process.env[key] = value;
        copied.add(key);
      }

      server.middlewares.use('/api/chat', async (req: any, res: any) => {
        try {
          const chunks: any[] = [];
          for await (const chunk of req) chunks.push(chunk);
          const { default: handler } = await server.ssrLoadModule('/netlify/functions/chat.mts');
          const abort = new AbortController();
          res.on('close', () => abort.abort());
          const response: Response = await handler(
            new Request(`http://${req.headers.host}/api/chat`, {
              method: req.method,
              headers: req.headers,
              body: req.method === 'POST' ? g.Buffer.concat(chunks) : undefined,
              signal: abort.signal,
            }),
            { ip: req.socket.remoteAddress },
          );
          res.writeHead(response.status, Object.fromEntries(response.headers));
          if (response.body) for await (const part of response.body as any) res.write(part);
          res.end();
        } catch (error) {
          server.config.logger.error(`/api/chat: ${(error as Error).message}`);
          if (res.headersSent) res.destroy();
          else res.writeHead(500).end();
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), seoFromContent(), versionFile(), chatApi(), adminApi()],
  build: {
    target: 'es2020',
    // three.js only loads lazily on capable desktops, so its size never affects first paint.
    chunkSizeWarningLimit: 1000,
    // /admin is a separate page: none of its code is downloaded by visitors.
    rolldownOptions: { input: { main: 'index.html', admin: 'admin/index.html' } },
  },
});
