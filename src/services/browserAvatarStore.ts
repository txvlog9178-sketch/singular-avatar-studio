import type { AvatarProject } from '../types/avatar';

const DB_NAME = 'singular-avatar-studio-db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_ASSETS = 'assets';

interface StoredAssetRecord {
  key: string;
  avatarId: string;
  filename: string;
  dataUrl: string;
}

const memoryProjects = new Map<string, AvatarProject>();
const memoryAssets = new Map<string, StoredAssetRecord>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

export function clearMemoryStore(): void {
  memoryProjects.clear();
  memoryAssets.clear();
}

function getDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
            db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_ASSETS)) {
            const assetsStore = db.createObjectStore(STORE_ASSETS, { keyPath: 'key' });
            assetsStore.createIndex('byAvatar', 'avatarId', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function wrapRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function wrapTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function idbListProjects(): Promise<AvatarProject[]> {
  const db = await getDb();
  if (!db) {
    return Array.from(memoryProjects.values()).map((p) => structuredClone(p));
  }
  const tx = db.transaction(STORE_PROJECTS, 'readonly');
  const store = tx.objectStore(STORE_PROJECTS);
  const result = await wrapRequest<AvatarProject[]>(store.getAll());
  return result ?? [];
}

export async function idbGetProject(id: string): Promise<AvatarProject | null> {
  const db = await getDb();
  if (!db) {
    const found = memoryProjects.get(id);
    return found ? structuredClone(found) : null;
  }
  const tx = db.transaction(STORE_PROJECTS, 'readonly');
  const store = tx.objectStore(STORE_PROJECTS);
  const result = await wrapRequest<AvatarProject | undefined>(store.get(id));
  return result ?? null;
}

export async function idbSaveProject(project: AvatarProject): Promise<AvatarProject> {
  const cloned = structuredClone(project);
  const db = await getDb();
  if (!db) {
    memoryProjects.set(cloned.id, cloned);
    return structuredClone(cloned);
  }
  const tx = db.transaction(STORE_PROJECTS, 'readwrite');
  tx.objectStore(STORE_PROJECTS).put(cloned);
  await wrapTransaction(tx);
  return cloned;
}

export async function idbDeleteProject(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    memoryProjects.delete(id);
    for (const [key, rec] of memoryAssets.entries()) {
      if (rec.avatarId === id) {
        memoryAssets.delete(key);
      }
    }
    return;
  }

  const tx = db.transaction([STORE_PROJECTS, STORE_ASSETS], 'readwrite');
  tx.objectStore(STORE_PROJECTS).delete(id);

  const assetStore = tx.objectStore(STORE_ASSETS);
  if (assetStore.indexNames.contains('byAvatar')) {
    const index = assetStore.index('byAvatar');
    const keys = await wrapRequest<IDBValidKey[]>(index.getAllKeys(id));
    for (const key of keys) {
      assetStore.delete(key);
    }
  } else {
    const allAssets = await wrapRequest<StoredAssetRecord[]>(assetStore.getAll());
    for (const item of allAssets) {
      if (item.avatarId === id) {
        assetStore.delete(item.key);
      }
    }
  }

  await wrapTransaction(tx);
}

export async function idbSaveAsset(
  avatarId: string,
  filename: string,
  dataUrl: string,
): Promise<void> {
  const key = `${avatarId}/${filename}`;
  const record: StoredAssetRecord = { key, avatarId, filename, dataUrl };
  const db = await getDb();
  if (!db) {
    memoryAssets.set(key, record);
    return;
  }
  const tx = db.transaction(STORE_ASSETS, 'readwrite');
  tx.objectStore(STORE_ASSETS).put(record);
  await wrapTransaction(tx);
}

export async function idbGetAsset(
  avatarId: string,
  filename: string,
): Promise<string | null> {
  const key = `${avatarId}/${filename}`;
  const db = await getDb();
  if (!db) {
    return memoryAssets.get(key)?.dataUrl ?? null;
  }
  const tx = db.transaction(STORE_ASSETS, 'readonly');
  const result = await wrapRequest<StoredAssetRecord | undefined>(
    tx.objectStore(STORE_ASSETS).get(key),
  );
  return result?.dataUrl ?? null;
}
