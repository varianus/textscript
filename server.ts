import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number.parseInt(process.env.PORT ?? '3000', 10);
const PASCAL_DIR = path.resolve(__dirname, 'pascal');

const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const BRANCH_PATTERN = /^[A-Za-z0-9_./-]+$/;
const SAFE_PATH_PATTERN = /^[A-Za-z0-9_./-]+$/;

function getRepoConfig() {
  const rawRepo = (process.env.GITHUB_REPO ?? 'varianus/textscript').trim();
  const rawBranch = (process.env.GITHUB_BRANCH ?? 'main').trim();
  const repo = REPO_PATTERN.test(rawRepo) ? rawRepo : 'varianus/textscript';
  const branch = BRANCH_PATTERN.test(rawBranch) && !rawBranch.includes('..') ? rawBranch : 'main';
  const token = (process.env.GITHUB_TOKEN ?? '').trim();
  return { repo, branch, token };
}

function validateRepoRelativePath(inputPath: unknown): string | null {
  if (typeof inputPath !== 'string') return null;
  const trimmed = inputPath.trim().replace(/^\/+/, '');
  if (!trimmed || trimmed.length > 260) return null;
  if (!SAFE_PATH_PATTERN.test(trimmed)) return null;
  if (trimmed.includes('..') || trimmed.startsWith('.git/') || trimmed === '.git') return null;
  return trimmed;
}

function encodeRepoPath(repoPath: string): string {
  return repoPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function githubRequest<T>(
  token: string,
  apiPath: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T | null; errorMessage?: string }> {
  const url = `https://api.github.com${apiPath}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'User-Agent': 'TextScript-Workbench',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const msg =
      parsed && typeof parsed === 'object' && 'message' in parsed && typeof (parsed as { message: unknown }).message === 'string'
        ? (parsed as { message: string }).message
        : `GitHub API returned HTTP ${res.status}`;
    return { ok: false, status: res.status, data: null, errorMessage: msg };
  }

  return { ok: true, status: res.status, data: parsed as T };
}

function collectPascalFiles(dir: string, baseDir: string, prefix = 'pascal'): Array<{ repoPath: string; content: string }> {
  const results: Array<{ repoPath: string; content: string }> = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.resolve(dir, entry.name);
    if (!fullPath.startsWith(baseDir + path.sep)) continue;

    if (entry.isDirectory()) {
      results.push(...collectPascalFiles(fullPath, baseDir, `${prefix}/${entry.name}`));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (['.pas', '.tsl', '.txt', '.csv', '.md', ''].includes(ext) || entry.name === 'Makefile') {
        results.push({
          repoPath: `${prefix}/${entry.name}`,
          content: fs.readFileSync(fullPath, 'utf8'),
        });
      }
    }
  }
  return results;
}

function verifySameOriginMutation(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  const xRequestedWith = req.headers['x-requested-with'];
  const host = (req.headers['x-forwarded-host'] as string | undefined) ?? req.headers.host;

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }

  if (xRequestedWith === 'TextScript') {
    next();
    return;
  }

  res.status(403).json({ error: 'Cross-origin mutation rejected.' });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/github/status', async (_req: Request, res: Response) => {
    const { repo, branch, token } = getRepoConfig();
    if (!token) {
      res.json({
        configured: false,
        connected: false,
        repo,
        branch,
        message: 'Set GITHUB_TOKEN in AI Studio Secrets to enable automatic synchronization.',
      });
      return;
    }

    try {
      const repoRes = await githubRequest<{ full_name: string; default_branch: string; private: boolean }>(
        token,
        `/repos/${repo}`
      );
      if (!repoRes.ok || !repoRes.data) {
        res.status(repoRes.status >= 400 ? 200 : 502).json({
          configured: true,
          connected: false,
          repo,
          branch,
          message: repoRes.errorMessage ?? 'Unable to access repository.',
        });
        return;
      }

      res.json({
        configured: true,
        connected: true,
        repo: repoRes.data.full_name,
        branch,
        defaultBranch: repoRes.data.default_branch,
        isPrivate: repoRes.data.private,
      });
    } catch (err) {
      res.json({
        configured: true,
        connected: false,
        repo,
        branch,
        message: err instanceof Error ? err.message : 'GitHub connection failed.',
      });
    }
  });

  app.get('/api/github/tree', async (_req: Request, res: Response) => {
    const { repo, branch, token } = getRepoConfig();
    if (!token) {
      res.status(401).json({ error: 'GITHUB_TOKEN is not configured in server environment.' });
      return;
    }

    try {
      const treeRes = await githubRequest<{
        tree: Array<{ path: string; type: string; sha: string; size?: number }>;
      }>(token, `/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`);

      if (!treeRes.ok || !treeRes.data) {
        res.status(treeRes.status).json({ error: treeRes.errorMessage ?? 'Failed to fetch repository tree.' });
        return;
      }

      const files = treeRes.data.tree
        .filter((item) => item.type === 'blob')
        .map((item) => ({ path: item.path, sha: item.sha, size: item.size ?? 0 }));

      res.json({ repo, branch, files });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to fetch tree.' });
    }
  });

  app.get('/api/github/file', async (req: Request, res: Response) => {
    const { repo, branch, token } = getRepoConfig();
    if (!token) {
      res.status(401).json({ error: 'GITHUB_TOKEN is not configured in server environment.' });
      return;
    }

    const filePath = validateRepoRelativePath(req.query.path);
    if (!filePath) {
      res.status(400).json({ error: 'Invalid repository file path.' });
      return;
    }

    try {
      const fileRes = await githubRequest<{ content?: string; encoding?: string; sha: string; path: string }>(
        token,
        `/repos/${repo}/contents/${encodeRepoPath(filePath)}?ref=${encodeURIComponent(branch)}`
      );

      if (!fileRes.ok || !fileRes.data) {
        res.status(fileRes.status).json({ error: fileRes.errorMessage ?? 'Failed to read file.' });
        return;
      }

      const rawBase64 = (fileRes.data.content ?? '').replace(/\n/g, '');
      const content = Buffer.from(rawBase64, 'base64').toString('utf8');
      res.json({ path: fileRes.data.path, sha: fileRes.data.sha, content });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to read file.' });
    }
  });

  app.put('/api/github/file', verifySameOriginMutation, async (req: Request, res: Response) => {
    const { repo, branch, token } = getRepoConfig();
    if (!token) {
      res.status(401).json({ error: 'GITHUB_TOKEN is not configured in server environment.' });
      return;
    }

    const body = req.body as { path?: unknown; content?: unknown; message?: unknown; sha?: unknown };
    const filePath = validateRepoRelativePath(body?.path);
    if (!filePath || typeof body?.content !== 'string') {
      res.status(400).json({ error: 'Valid path and string content are required.' });
      return;
    }

    const commitMessage =
      typeof body.message === 'string' && body.message.trim().length > 0
        ? body.message.trim().slice(0, 200)
        : `Sync ${filePath} from TextScript Workbench`;

    try {
      let existingSha = typeof body.sha === 'string' && body.sha.trim() ? body.sha.trim() : undefined;
      if (!existingSha) {
        const lookup = await githubRequest<{ sha: string }>(
          token,
          `/repos/${repo}/contents/${encodeRepoPath(filePath)}?ref=${encodeURIComponent(branch)}`
        );
        if (lookup.ok && lookup.data?.sha) {
          existingSha = lookup.data.sha;
        }
      }

      const putRes = await githubRequest<{
        content: { path: string; sha: string };
        commit: { sha: string; html_url?: string };
      }>(token, `/repos/${repo}/contents/${encodeRepoPath(filePath)}`, {
        method: 'PUT',
        body: JSON.stringify({
          message: commitMessage,
          content: Buffer.from(body.content, 'utf8').toString('base64'),
          branch,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      });

      if (!putRes.ok || !putRes.data) {
        res.status(putRes.status).json({ error: putRes.errorMessage ?? 'Failed to commit file.' });
        return;
      }

      res.json({
        path: putRes.data.content.path,
        fileSha: putRes.data.content.sha,
        commitSha: putRes.data.commit.sha,
        syncedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Commit failed.' });
    }
  });

  app.post('/api/github/sync-pascal', verifySameOriginMutation, async (req: Request, res: Response) => {
    const { repo, branch, token } = getRepoConfig();
    if (!token) {
      res.status(401).json({ error: 'GITHUB_TOKEN is not configured in server environment.' });
      return;
    }

    const body = req.body as { message?: unknown };
    const commitMessage =
      typeof body?.message === 'string' && body.message.trim().length > 0
        ? body.message.trim().slice(0, 200)
        : 'Sync FreePascal TextScript interpreter, CLI, docs, and examples';

    try {
      const localFiles = collectPascalFiles(PASCAL_DIR, PASCAL_DIR, 'pascal');
      if (localFiles.length === 0) {
        res.status(404).json({ error: 'No local FreePascal source files found.' });
        return;
      }

      // 1. Get branch HEAD commit
      const refRes = await githubRequest<{ object: { sha: string } }>(
        token,
        `/repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`
      );
      if (!refRes.ok || !refRes.data) {
        res.status(refRes.status).json({ error: refRes.errorMessage ?? `Branch "${branch}" not found.` });
        return;
      }
      const headCommitSha = refRes.data.object.sha;

      // 2. Get base tree SHA from HEAD commit
      const commitRes = await githubRequest<{ tree: { sha: string } }>(
        token,
        `/repos/${repo}/git/commits/${headCommitSha}`
      );
      if (!commitRes.ok || !commitRes.data) {
        res.status(commitRes.status).json({ error: commitRes.errorMessage ?? 'Failed to inspect HEAD commit.' });
        return;
      }
      const baseTreeSha = commitRes.data.tree.sha;

      // 3. Create blobs for each local /pascal file
      const treeEntries: Array<{ path: string; mode: '100644'; type: 'blob'; sha: string }> = [];
      for (const file of localFiles) {
        const blobRes = await githubRequest<{ sha: string }>(token, `/repos/${repo}/git/blobs`, {
          method: 'POST',
          body: JSON.stringify({
            content: Buffer.from(file.content, 'utf8').toString('base64'),
            encoding: 'base64',
          }),
        });
        if (!blobRes.ok || !blobRes.data) {
          res.status(blobRes.status).json({ error: blobRes.errorMessage ?? `Failed to upload ${file.repoPath}.` });
          return;
        }
        treeEntries.push({
          path: file.repoPath,
          mode: '100644',
          type: 'blob',
          sha: blobRes.data.sha,
        });
      }

      // 4. Create new tree
      const newTreeRes = await githubRequest<{ sha: string }>(token, `/repos/${repo}/git/trees`, {
        method: 'POST',
        body: JSON.stringify({
          base_tree: baseTreeSha,
          tree: treeEntries,
        }),
      });
      if (!newTreeRes.ok || !newTreeRes.data) {
        res.status(newTreeRes.status).json({ error: newTreeRes.errorMessage ?? 'Failed to create tree.' });
        return;
      }

      // 5. Create commit
      const newCommitRes = await githubRequest<{ sha: string }>(token, `/repos/${repo}/git/commits`, {
        method: 'POST',
        body: JSON.stringify({
          message: commitMessage,
          tree: newTreeRes.data.sha,
          parents: [headCommitSha],
        }),
      });
      if (!newCommitRes.ok || !newCommitRes.data) {
        res.status(newCommitRes.status).json({ error: newCommitRes.errorMessage ?? 'Failed to create commit.' });
        return;
      }

      // 6. Update branch ref
      const updateRefRes = await githubRequest<{ object: { sha: string } }>(
        token,
        `/repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            sha: newCommitRes.data.sha,
          }),
        }
      );
      if (!updateRefRes.ok) {
        res.status(updateRefRes.status).json({ error: updateRefRes.errorMessage ?? 'Failed to update branch ref.' });
        return;
      }

      res.json({
        repo,
        branch,
        commitSha: newCommitRes.data.sha,
        filesSynced: localFiles.length,
        syncedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Repository sync failed.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req: Request, res: Response, next: NextFunction) => {
      try {
        const template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TextScript server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
