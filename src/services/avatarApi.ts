import type { AvatarProject, AvatarSummary } from '../types/avatar';
import {
  idbDeleteProject,
  idbGetAsset,
  idbGetProject,
  idbListProjects,
  idbSaveAsset,
  idbSaveProject,
} from './browserAvatarStore';

export type StorageMode = 'server' | 'static';

let detectedMode: StorageMode | null = null;
let detectPromise: Promise<StorageMode> | null = null;
const staticBuiltinIds = new Set<string>([
  'singular-starcat',
  'singular-nova',
  'singular-echo',
]);

export function resetStorageModeForTest(): void {
  detectedMode = null;
  detectPromise = null;
  staticBuiltinIds.clear();
  staticBuiltinIds.add('singular-starcat');
  staticBuiltinIds.add('singular-nova');
  staticBuiltinIds.add('singular-echo');
}

export function resolveAppUrl(
  relativePath: string,
  baseOverride?: string,
  locationOverride?: string,
): string {
  const cleanRel = relativePath.replace(/^\/+/, '');
  const base = baseOverride ?? ((import.meta as any).env?.BASE_URL || './');
  const loc =
    locationOverride ??
    (typeof window !== 'undefined' ? window.location.href : 'http://localhost/');
  const baseNormalized = base.endsWith('/') ? base : `${base}/`;
  const resolvedBase = new URL(baseNormalized, loc);
  return new URL(cleanRel, resolvedBase).toString();
}

export function getStorageMode(): StorageMode {
  if (detectedMode) return detectedMode;
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('storage') === 'static') return 'static';
    const host = window.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    if (!isLocal) return 'static';
  }
  return 'server';
}

export function isStaticBuiltinAvatar(id: string): boolean {
  return staticBuiltinIds.has(id);
}

async function ensureStorageMode(): Promise<StorageMode> {
  if (detectedMode) return detectedMode;
  if (detectPromise) return detectPromise;

  detectPromise = (async (): Promise<StorageMode> => {
    if (typeof window === 'undefined') {
      detectedMode = 'static';
      return detectedMode;
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get('storage') === 'static') {
      detectedMode = 'static';
      return detectedMode;
    }

    const host = window.location.hostname;
    const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    if (!isLocal) {
      detectedMode = 'static';
      return detectedMode;
    }

    try {
      const res = await fetch('/api/avatars');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = await res.json();
        if (Array.isArray(data?.avatars)) {
          detectedMode = 'server';
          return detectedMode;
        }
      }
    } catch {
      // Fall back to static mode when local API is unavailable
    }

    detectedMode = 'static';
    return detectedMode;
  })();

  return detectPromise;
}

function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `avatar-${Date.now()}`;
}

async function buildSummaryFromProject(
  project: AvatarProject,
): Promise<AvatarSummary> {
  const headOrFirst =
    project.layers?.find((l) => l.role === 'head' && l.visible) ??
    project.layers?.find((l) => l.visible) ??
    project.layers?.[0];

  let previewUrl = '';
  if (headOrFirst) {
    previewUrl =
      (await idbGetAsset(project.id, headOrFirst.filename)) ??
      resolveAppUrl(
        `avatars/${encodeURIComponent(project.id)}/assets/${encodeURIComponent(headOrFirst.filename)}`,
      );
  }

  return {
    id: project.id,
    name: project.name || project.id,
    description: project.description || '',
    layerCount: Array.isArray(project.layers) ? project.layers.length : 0,
    updatedAt: project.updatedAt || '',
    previewUrl,
  };
}

export async function listAvatars(): Promise<AvatarSummary[]> {
  const mode = await ensureStorageMode();

  if (mode === 'server') {
    const res = await fetch('/api/avatars');
    if (!res.ok) throw new Error('无法获取角色列表');
    const data = await res.json();
    return data.avatars ?? [];
  }

  let staticSummaries: AvatarSummary[] = [];
  try {
    const manifestUrl = resolveAppUrl('avatars/index.json');
    const res = await fetch(manifestUrl);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.avatars)) {
        staticSummaries = data.avatars;
        for (const item of staticSummaries) {
          if (item?.id) staticBuiltinIds.add(item.id);
        }
      }
    }
  } catch {
    // Allow IndexedDB-only list if static manifest is missing
  }

  const idbProjects = await idbListProjects();
  const byId = new Map<string, AvatarSummary>();

  for (const summary of staticSummaries) {
    byId.set(summary.id, {
      ...summary,
      previewUrl: summary.previewUrl ? resolveAppUrl(summary.previewUrl) : '',
    });
  }

  for (const project of idbProjects) {
    const summary = await buildSummaryFromProject(project);
    const existing = byId.get(project.id);
    if (existing) {
      byId.set(project.id, {
        ...existing,
        name: summary.name,
        description: summary.description,
        layerCount: summary.layerCount,
        updatedAt: summary.updatedAt,
      });
    } else {
      byId.set(project.id, summary);
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getAvatar(id: string): Promise<AvatarProject> {
  const mode = await ensureStorageMode();

  if (mode === 'server') {
    const res = await fetch(`/api/avatars/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`无法加载角色: ${id}`);
    const data = await res.json();
    return data.avatar;
  }

  const localProject = await idbGetProject(id);
  if (localProject) return localProject;

  const url = resolveAppUrl(`avatars/${encodeURIComponent(id)}/avatar.json`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`无法加载角色: ${id}`);
  return (await res.json()) as AvatarProject;
}

export async function saveAvatarConfig(project: AvatarProject): Promise<AvatarProject> {
  const mode = await ensureStorageMode();

  if (mode === 'server') {
    const res = await fetch(`/api/avatars/${encodeURIComponent(project.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || '保存角色配置失败');
    }
    const data = await res.json();
    return data.avatar;
  }

  const updated: AvatarProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  return await idbSaveProject(updated);
}

export async function createAvatarProject(payload: {
  id?: string;
  name: string;
  description?: string;
  config: AvatarProject;
  assets: { filename: string; dataUrl: string }[];
}): Promise<AvatarProject> {
  const mode = await ensureStorageMode();

  if (mode === 'server') {
    const res = await fetch('/api/avatars', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || '创建角色项目失败');
    }
    const data = await res.json();
    return data.avatar;
  }

  const existingIds = new Set<string>(staticBuiltinIds);
  const idbProjects = await idbListProjects();
  for (const p of idbProjects) existingIds.add(p.id);

  const baseId = slugify(payload.id || payload.name || 'avatar');
  let id = baseId;
  let suffix = 1;
  while (existingIds.has(id)) {
    id = `${baseId}-${suffix++}`;
  }

  for (const asset of payload.assets) {
    if (!asset?.filename || !asset?.dataUrl) continue;
    await idbSaveAsset(id, asset.filename, asset.dataUrl);
  }

  const now = new Date().toISOString();
  const project: AvatarProject = {
    ...payload.config,
    id,
    name: payload.name || payload.config?.name || id,
    description: payload.description ?? payload.config?.description ?? '',
    createdAt: payload.config?.createdAt || now,
    updatedAt: now,
  };

  return await idbSaveProject(project);
}

export async function uploadAvatarAsset(
  avatarId: string,
  filename: string,
  dataUrl: string,
): Promise<void> {
  const mode = await ensureStorageMode();

  if (mode === 'server') {
    const res = await fetch(`/api/avatars/${encodeURIComponent(avatarId)}/assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, dataUrl }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || '上传图层素材失败');
    }
    return;
  }

  await idbSaveAsset(avatarId, filename, dataUrl);
}

export async function deleteAvatarProject(id: string): Promise<void> {
  const mode = await ensureStorageMode();

  if (mode === 'server') {
    const res = await fetch(`/api/avatars/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error('删除角色失败');
    }
    return;
  }

  await idbDeleteProject(id);
}

export async function resolveAvatarAssetUrl(
  avatarId: string,
  filename: string,
  cacheBust = '',
): Promise<string> {
  const mode = await ensureStorageMode();
  const encodedId = encodeURIComponent(avatarId);
  const encodedFile = encodeURIComponent(filename);

  if (mode === 'server') {
    return `/avatars/${encodedId}/assets/${encodedFile}${cacheBust ? `?t=${cacheBust}` : ''}`;
  }

  const localDataUrl = await idbGetAsset(avatarId, filename);
  if (localDataUrl) {
    return localDataUrl;
  }

  const staticUrl = resolveAppUrl(`avatars/${encodedId}/assets/${encodedFile}`);
  return cacheBust ? `${staticUrl}?t=${cacheBust}` : staticUrl;
}
