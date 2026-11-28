import { ALBUM_MAX } from '../core/constants.ts';

export interface AlbumEntry {
  id: string;
  levelId: string;
  levelName: string;
  stars: number;
  dataUrl: string;
  createdAt: number;
  width: number;
  height: number;
}

const DB_NAME = 'minihome-album';
const STORE = 'shots';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB 不可用'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB 打开失败'));
  });
}

/**
 * 纪念相册：保存玩家真实完成的房间布局截图（不是概念图）。
 * IndexedDB 存大图，避免撑爆 localStorage；不可用时降级为内存。
 */
export class AlbumStore {
  private memory: AlbumEntry[] = [];
  available = typeof indexedDB !== 'undefined';

  async add(entry: Omit<AlbumEntry, 'id' | 'createdAt'>): Promise<AlbumEntry> {
    const full: AlbumEntry = {
      ...entry,
      id: `shot_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      createdAt: Date.now(),
    };
    this.memory.unshift(full);
    if (this.memory.length > ALBUM_MAX) this.memory.length = ALBUM_MAX;
    if (!this.available) return full;
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(full);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      this.available = false;
    }
    return full;
  }

  async list(): Promise<AlbumEntry[]> {
    if (!this.available) return [...this.memory];
    try {
      const db = await openDb();
      const rows = await new Promise<AlbumEntry[]>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve((req.result as AlbumEntry[]) ?? []);
        req.onerror = () => reject(req.error);
      });
      db.close();
      const sorted = rows.sort((a, b) => b.createdAt - a.createdAt);
      this.memory = sorted.slice(0, ALBUM_MAX);
      return sorted;
    } catch {
      this.available = false;
      return [...this.memory];
    }
  }

  async remove(id: string): Promise<void> {
    this.memory = this.memory.filter((e) => e.id !== id);
    if (!this.available) return;
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      this.available = false;
    }
  }

  async clear(): Promise<void> {
    this.memory = [];
    if (!this.available) return;
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {
      this.available = false;
    }
  }
}
