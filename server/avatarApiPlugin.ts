import fs from 'node:fs/promises';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

const AVATARS_ROOT = path.resolve(process.cwd(), 'avatars');
const MAX_BODY_BYTES = 100 * 1024 * 1024; // 100 MB for multi-PNG / PSD imports

function isSafeSlug(slug: string): boolean {
  return /^[a-zA-Z0-9_-]{1,64}$/.test(slug);
}

function isSafeFilename(filename: string): boolean {
  return /^[a-zA-Z0-9._-]{1,128}$/.test(filename) && !filename.includes('..');
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });

    req.on('error', reject);
  });
}

function decodeDataUrl(dataUrl: string): Buffer {
  const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(dataUrl);
  const base64 = match ? match[1] : dataUrl;
  return Buffer.from(base64, 'base64');
}

async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `avatar-${Date.now()}`;
}

async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
): Promise<void> {
  const rawUrl = req.url || '/';
  const pathname = rawUrl.split('?')[0];

  // Serve PNG assets from /avatars/:id/assets/:filename
  const assetMatch = /^\/avatars\/([a-zA-Z0-9_-]+)\/assets\/([a-zA-Z0-9._-]+)$/.exec(pathname);
  if (assetMatch && req.method === 'GET') {
    const [, id, filename] = assetMatch;
    if (!isSafeSlug(id) || !isSafeFilename(filename)) {
      sendJson(res, 400, { error: 'Invalid asset path' });
      return;
    }
    const filePath = path.join(AVATARS_ROOT, id, 'assets', filename);
    try {
      const data = await fs.readFile(filePath);
      res.statusCode = 200;
      res.setHeader('Content-Type', filename.endsWith('.png') ? 'image/png' : 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(data);
    } catch {
      res.statusCode = 404;
      res.end('Asset not found');
    }
    return;
  }

  if (!pathname.startsWith('/api/avatars')) {
    next();
    return;
  }

  try {
    await ensureDir(AVATARS_ROOT);

    // GET /api/avatars — list all projects
    if (pathname === '/api/avatars' && req.method === 'GET') {
      const entries = await fs.readdir(AVATARS_ROOT, { withFileTypes: true });
      const summaries = [];

      for (const entry of entries) {
        if (!entry.isDirectory() || !isSafeSlug(entry.name)) continue;
        const configPath = path.join(AVATARS_ROOT, entry.name, 'avatar.json');
        try {
          const raw = await fs.readFile(configPath, 'utf-8');
          const project = JSON.parse(raw);
          const headOrFirst =
            project.layers?.find((l: any) => l.role === 'head' && l.visible) ??
            project.layers?.find((l: any) => l.visible) ??
            project.layers?.[0];
          summaries.push({
            id: entry.name,
            name: project.name || entry.name,
            description: project.description || '',
            layerCount: Array.isArray(project.layers) ? project.layers.length : 0,
            updatedAt: project.updatedAt || '',
            previewUrl: headOrFirst
              ? `/avatars/${entry.name}/assets/${headOrFirst.filename}`
              : '',
          });
        } catch {
          // Skip folders without valid avatar.json
        }
      }

      summaries.sort((a, b) => a.name.localeCompare(b.name));
      sendJson(res, 200, { avatars: summaries });
      return;
    }

    // POST /api/avatars — create new avatar project + upload assets
    if (pathname === '/api/avatars' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const baseId = slugify(body.id || body.name || 'avatar');
      let id = baseId;
      let suffix = 1;
      while (true) {
        try {
          await fs.access(path.join(AVATARS_ROOT, id));
          id = `${baseId}-${suffix++}`;
        } catch {
          break;
        }
      }

      const projectDir = path.join(AVATARS_ROOT, id);
      const assetsDir = path.join(projectDir, 'assets');
      await ensureDir(assetsDir);

      if (Array.isArray(body.assets)) {
        for (const asset of body.assets) {
          if (!asset?.filename || !asset?.dataUrl || !isSafeFilename(asset.filename)) continue;
          const buffer = decodeDataUrl(asset.dataUrl);
          await fs.writeFile(path.join(assetsDir, asset.filename), buffer);
        }
      }

      const now = new Date().toISOString();
      const project = {
        ...body.config,
        id,
        name: body.name || body.config?.name || id,
        description: body.description ?? body.config?.description ?? '',
        createdAt: body.config?.createdAt || now,
        updatedAt: now,
      };

      await fs.writeFile(
        path.join(projectDir, 'avatar.json'),
        JSON.stringify(project, null, 2),
        'utf-8',
      );
      sendJson(res, 201, { avatar: project });
      return;
    }

    // POST /api/avatars/:id/assets — add or replace PNG asset
    const uploadMatch = /^\/api\/avatars\/([a-zA-Z0-9_-]+)\/assets$/.exec(pathname);
    if (uploadMatch && req.method === 'POST') {
      const id = uploadMatch[1];
      if (!isSafeSlug(id)) {
        sendJson(res, 400, { error: 'Invalid avatar ID' });
        return;
      }
      const body = await readJsonBody(req);
      if (!body.filename || !body.dataUrl || !isSafeFilename(body.filename)) {
        sendJson(res, 400, { error: 'Invalid filename or dataUrl' });
        return;
      }
      const assetsDir = path.join(AVATARS_ROOT, id, 'assets');
      await ensureDir(assetsDir);
      await fs.writeFile(path.join(assetsDir, body.filename), decodeDataUrl(body.dataUrl));
      sendJson(res, 200, { ok: true, filename: body.filename });
      return;
    }

    // GET / PUT / DELETE /api/avatars/:id
    const idMatch = /^\/api\/avatars\/([a-zA-Z0-9_-]+)$/.exec(pathname);
    if (idMatch) {
      const id = idMatch[1];
      if (!isSafeSlug(id)) {
        sendJson(res, 400, { error: 'Invalid avatar ID' });
        return;
      }
      const projectDir = path.join(AVATARS_ROOT, id);
      const configPath = path.join(projectDir, 'avatar.json');

      if (req.method === 'GET') {
        try {
          const raw = await fs.readFile(configPath, 'utf-8');
          sendJson(res, 200, { avatar: JSON.parse(raw) });
        } catch {
          sendJson(res, 404, { error: 'Avatar not found' });
        }
        return;
      }

      if (req.method === 'PUT') {
        const body = await readJsonBody(req);
        const project = {
          ...body,
          id,
          updatedAt: new Date().toISOString(),
        };
        await ensureDir(projectDir);
        await fs.writeFile(configPath, JSON.stringify(project, null, 2), 'utf-8');
        sendJson(res, 200, { avatar: project });
        return;
      }

      if (req.method === 'DELETE') {
        await fs.rm(projectDir, { recursive: true, force: true });
        sendJson(res, 200, { ok: true });
        return;
      }
    }

    sendJson(res, 404, { error: 'Endpoint not found' });
  } catch (err: any) {
    sendJson(res, 500, { error: err?.message || 'Internal server error' });
  }
}

export function avatarApiPlugin(): Plugin {
  return {
    name: 'singular-avatar-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleApiRequest(req, res, next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleApiRequest(req, res, next);
      });
    },
    async writeBundle(options) {
      const outDir = options.dir
        ? path.resolve(options.dir)
        : path.resolve(process.cwd(), 'dist');
      const targetAvatarsRoot = path.join(outDir, 'avatars');
      await ensureDir(targetAvatarsRoot);

      try {
        const entries = await fs.readdir(AVATARS_ROOT, { withFileTypes: true });
        const summaries = [];

        for (const entry of entries) {
          if (!entry.isDirectory() || !isSafeSlug(entry.name)) continue;
          const srcProjectDir = path.join(AVATARS_ROOT, entry.name);
          const srcConfigPath = path.join(srcProjectDir, 'avatar.json');

          let rawConfig: string;
          let project: any;
          try {
            rawConfig = await fs.readFile(srcConfigPath, 'utf-8');
            project = JSON.parse(rawConfig);
          } catch {
            continue;
          }

          const destProjectDir = path.join(targetAvatarsRoot, entry.name);
          const destAssetsDir = path.join(destProjectDir, 'assets');
          await ensureDir(destAssetsDir);
          await fs.writeFile(path.join(destProjectDir, 'avatar.json'), rawConfig, 'utf-8');

          const srcAssetsDir = path.join(srcProjectDir, 'assets');
          try {
            const assetEntries = await fs.readdir(srcAssetsDir, { withFileTypes: true });
            for (const asset of assetEntries) {
              if (!asset.isFile() || !isSafeFilename(asset.name)) continue;
              await fs.copyFile(
                path.join(srcAssetsDir, asset.name),
                path.join(destAssetsDir, asset.name),
              );
            }
          } catch {
            // Avatar has no assets directory
          }

          const headOrFirst =
            project.layers?.find((l: any) => l.role === 'head' && l.visible) ??
            project.layers?.find((l: any) => l.visible) ??
            project.layers?.[0];

          summaries.push({
            id: entry.name,
            name: project.name || entry.name,
            description: project.description || '',
            layerCount: Array.isArray(project.layers) ? project.layers.length : 0,
            updatedAt: project.updatedAt || '',
            previewUrl: headOrFirst
              ? `avatars/${entry.name}/assets/${headOrFirst.filename}`
              : '',
          });
        }

        summaries.sort((a, b) => a.name.localeCompare(b.name));
        await fs.writeFile(
          path.join(targetAvatarsRoot, 'index.json'),
          JSON.stringify({ avatars: summaries }, null, 2),
          'utf-8',
        );
      } catch (err) {
        console.warn('[singular-avatar-api] Failed to bundle static avatars:', err);
      }
    },
  };
}
