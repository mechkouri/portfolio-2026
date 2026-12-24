// Where the content lives. In production: the GitHub repository (every publish is one commit).
export const FILES = ['settings', 'interface', 'hero', 'experience', 'projects', 'services', 'automation', 'skills', 'education'] as const;
export type FileName = (typeof FILES)[number];
export type Files = Partial<Record<FileName, unknown>>;

export interface Upload {
  /** Public path on the site, e.g. /images/uploads/photo-1a2b3c4d.webp */
  path: string;
  sha: string;
}
export interface Version {
  sha: string;
  message: string;
  date: string;
}

export class Conflict extends Error {}

export interface Store {
  read(ref?: string): Promise<{ base: string; files: Files }>;
  putBlob(base64: string): Promise<string>;
  getBlob(sha: string): Promise<Buffer>;
  publish(change: { base: string; files: Files; uploads: Upload[]; message: string }): Promise<string>;
  history(): Promise<Version[]>;
}

export const toJson = (value: unknown) => JSON.stringify(value, null, 2) + '\n';

export function githubStore({ token, repo, branch, fetcher = fetch }: { token: string; repo: string; branch: string; fetcher?: typeof fetch }): Store {
  async function api(path: string, init: { method?: string; body?: unknown } = {}): Promise<any> {
    const res = await fetcher(`https://api.github.com/repos/${repo}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'portfolio-admin',
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
    if (!res.ok) throw Object.assign(new Error(`GitHub ${res.status} on ${path}`), { status: res.status });
    return res.json();
  }

  const head = async (): Promise<string> => (await api(`/git/ref/heads/${branch}`)).object.sha;

  /** name -> blob sha of every content file at a commit. */
  async function contentTree(commit: string): Promise<Map<string, string>> {
    const entries: { name: string; sha: string }[] = await api(`/contents/content?ref=${commit}`);
    return new Map(entries.map((e) => [e.name, e.sha]));
  }

  const getBlob = async (sha: string) => Buffer.from((await api(`/git/blobs/${sha}`)).content, 'base64');

  return {
    getBlob,
    async read(ref) {
      const base = await head();
      const tree = await contentTree(ref ?? base);
      const files: Files = {};
      await Promise.all(
        FILES.map(async (name) => {
          const sha = tree.get(`${name}.json`);
          if (sha) files[name] = JSON.parse((await getBlob(sha)).toString('utf8'));
        }),
      );
      return { base, files };
    },
    async putBlob(base64) {
      return (await api('/git/blobs', { method: 'POST', body: { content: base64, encoding: 'base64' } })).sha;
    },
    async publish({ base, files, uploads, message }) {
      const current = await head();
      if (current !== base) {
        // Code commits are fine; only a change to the content itself would be overwritten.
        const [before, after] = await Promise.all([contentTree(base), contentTree(current)]);
        if (Object.keys(files).some((name) => before.get(`${name}.json`) !== after.get(`${name}.json`))) throw new Conflict();
      }
      const parent = await api(`/git/commits/${current}`);
      const tree = await api('/git/trees', {
        method: 'POST',
        body: {
          base_tree: parent.tree.sha,
          tree: [
            ...Object.entries(files).map(([name, value]) => ({ path: `content/${name}.json`, mode: '100644', type: 'blob', content: toJson(value) })),
            ...uploads.map((u) => ({ path: `public${u.path}`, mode: '100644', type: 'blob', sha: u.sha })),
          ],
        },
      });
      const commit = await api('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [current] } });
      try {
        await api(`/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
      } catch (error) {
        if ((error as { status?: number }).status === 422) throw new Conflict();
        throw error;
      }
      return commit.sha;
    },
    async history() {
      const commits = await api(`/commits?sha=${branch}&path=content&per_page=20`);
      return commits.map((c: any) => ({ sha: c.sha, message: c.commit.message.split('\n')[0], date: c.commit.author.date }));
    },
  };
}
