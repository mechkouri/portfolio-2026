// Local development only (wired up in vite.config.ts): "publish" writes into your working copy. Nothing is committed.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { FILES, toJson, type Files, type Store } from './store.mts';

export function localStore(root: string): Store {
  const blobs = new Map<string, Buffer>();
  const read = async (): Promise<Files> => Object.fromEntries(await Promise.all(FILES.map(async (n) => [n, JSON.parse(await readFile(join(root, 'content', `${n}.json`), 'utf8'))])));
  const fingerprint = (files: Files) => createHash('sha1').update(JSON.stringify(files)).digest('hex');

  return {
    async read() {
      const files = await read();
      return { base: fingerprint(files), files };
    },
    async putBlob(base64) {
      const data = Buffer.from(base64, 'base64');
      const sha = createHash('sha1').update(data).digest('hex');
      blobs.set(sha, data);
      return sha;
    },
    async getBlob(sha) {
      const data = blobs.get(sha);
      if (!data) throw new Error('unknown file');
      return data;
    },
    async publish({ files, uploads }) {
      for (const u of uploads) {
        const target = join(root, 'public', u.path);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, await this.getBlob(u.sha));
      }
      for (const [name, value] of Object.entries(files)) await writeFile(join(root, 'content', `${name}.json`), toJson(value));
      return fingerprint(await read());
    },
    async history() {
      return [];
    },
  };
}
