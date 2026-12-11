import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createAvatarProject,
  deleteAvatarProject,
  getAvatar,
  getStorageMode,
  listAvatars,
  resetStorageModeForTest,
  resolveAppUrl,
  resolveAvatarAssetUrl,
  saveAvatarConfig,
  uploadAvatarAsset,
} from '../src/services/avatarApi';
import { clearMemoryStore } from '../src/services/browserAvatarStore';
import { DEFAULT_ANIMATION_SETTINGS, type AvatarProject } from '../src/types/avatar';

function mockWindow(href: string) {
  const url = new URL(href);
  vi.stubGlobal('window', {
    location: {
      href: url.href,
      hostname: url.hostname,
      search: url.search,
      pathname: url.pathname,
      origin: url.origin,
    },
  });
}

describe('avatarStorage dual-mode API', () => {
  beforeEach(() => {
    resetStorageModeForTest();
    clearMemoryStore();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves relative app URLs cleanly for root, subpath, and relative bases', () => {
    expect(resolveAppUrl('avatars/index.json', '/', 'https://example.com/')).toBe(
      'https://example.com/avatars/index.json',
    );
    expect(
      resolveAppUrl(
        '/avatars/singular-starcat/avatar.json',
        '/singular-live2d/',
        'https://user.github.io/singular-live2d/?avatar=singular-starcat',
      ),
    ).toBe('https://user.github.io/singular-live2d/avatars/singular-starcat/avatar.json');
    expect(
      resolveAppUrl(
        'avatars/index.json',
        './',
        'https://user.github.io/singular-live2d/?avatar=singular-starcat',
      ),
    ).toBe('https://user.github.io/singular-live2d/avatars/index.json');
  });

  it('falls back to static mode when /api/avatars returns 200 text/html (SPA rewrite trap)', async () => {
    mockWindow('http://localhost:4188/');
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/avatars') {
        return new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        });
      }
      if (url.endsWith('avatars/index.json')) {
        return new Response(
          JSON.stringify({
            avatars: [
              {
                id: 'singular-starcat',
                name: '星瞳猫娘',
                description: 'static',
                layerCount: 17,
                updatedAt: '2026-12-11T00:00:00.000Z',
                previewUrl: 'avatars/singular-starcat/assets/03_body_full.png',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      return new Response('Not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const list = await listAvatars();
    expect(getStorageMode()).toBe('static');
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('singular-starcat');
  });

  it('uses static mode directly on public hostnames and supports full browser CRUD', async () => {
    mockWindow('https://fans.singular.studio/?avatar=singular-starcat');
    const starcatProject: AvatarProject = {
      id: 'singular-starcat',
      name: '星瞳猫娘',
      description: 'Builtin showcase avatar',
      version: 1,
      canvasWidth: 1198,
      canvasHeight: 2048,
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z',
      layers: [
        {
          id: 'body',
          name: '立绘主体',
          filename: '03_body_full.png',
          role: 'full_character',
          visible: true,
          zIndex: 3,
          opacity: 1,
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          rotation: 0,
          depth: 1,
          attachTo: 'body',
          meshSegmentsX: 24,
          meshSegmentsY: 28,
          physics: {
            enabled: false,
            stiffness: 0.14,
            damping: 0.85,
            gravity: 0.08,
            swayAmp: 1,
            windScale: 1,
            bendPower: 1,
            anchorMode: 'top',
          },
        },
      ],
      animation: { ...DEFAULT_ANIMATION_SETTINGS },
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === 'https://fans.singular.studio/avatars/index.json') {
        return new Response(
          JSON.stringify({
            avatars: [
              {
                id: 'singular-starcat',
                name: '星瞳猫娘',
                description: 'Builtin showcase avatar',
                layerCount: 1,
                updatedAt: '2026-12-11T00:00:00.000Z',
                previewUrl: 'avatars/singular-starcat/assets/03_body_full.png',
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url === 'https://fans.singular.studio/avatars/singular-starcat/avatar.json') {
        return new Response(JSON.stringify(starcatProject), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    // Ensure no /api/avatars probe is sent on public domains
    const initialList = await listAvatars();
    expect(getStorageMode()).toBe('static');
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/api/avatars'))).toBe(false);
    expect(initialList.map((a) => a.id)).toEqual(['singular-starcat']);

    const loadedBuiltin = await getAvatar('singular-starcat');
    expect(loadedBuiltin.name).toBe('星瞳猫娘');
    expect(await resolveAvatarAssetUrl('singular-starcat', '03_body_full.png')).toBe(
      'https://fans.singular.studio/avatars/singular-starcat/assets/03_body_full.png',
    );

    // Fan imports a custom avatar in static mode
    const created = await createAvatarProject({
      name: 'Fan Custom Maid',
      config: { ...starcatProject, id: 'fan-custom-maid', name: 'Fan Custom Maid' },
      assets: [{ filename: '01_body.png', dataUrl: 'data:image/png;base64,AAA=' }],
    });
    expect(created.id).toBe('fan-custom-maid');

    await uploadAvatarAsset('fan-custom-maid', '02_hair.png', 'data:image/png;base64,BBB=');
    expect(await resolveAvatarAssetUrl('fan-custom-maid', '02_hair.png')).toBe(
      'data:image/png;base64,BBB=',
    );

    created.name = 'Fan Custom Maid Edited';
    await saveAvatarConfig(created);
    const reloaded = await getAvatar('fan-custom-maid');
    expect(reloaded.name).toBe('Fan Custom Maid Edited');

    const updatedList = await listAvatars();
    expect(updatedList.map((a) => a.id)).toContain('fan-custom-maid');

    await deleteAvatarProject('fan-custom-maid');
    const afterDeleteList = await listAvatars();
    expect(afterDeleteList.map((a) => a.id)).toEqual(['singular-starcat']);
  });
});
