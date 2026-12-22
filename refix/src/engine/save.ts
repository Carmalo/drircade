// Save slots. A save is written to a new generation, read back and checked, and only then
// does the slot pointer move. The previous generation stays as a backup.

import { from1 } from '../sim/migrate.ts';

export const SCHEMA = 2;

export interface SaveMeta { slot: string; savedAt: number; day: number; minutes: number }
interface Pointer extends SaveMeta { gen: number; prev: number | null }
interface Envelope { v: number; crc: number; body: string }

export interface KV {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

/** migrations[n] turns a version n body into version n + 1. */
const migrations: Record<number, (old: any) => any> = { 1: from1 };

export function crc32(s: string) {
  let c = ~0;
  for (const b of new TextEncoder().encode(s)) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function open(env: unknown): any | null {
  const e = env as Envelope | null | undefined;
  if (!e || typeof e.body !== 'string' || crc32(e.body) !== e.crc || e.v > SCHEMA) return null;
  try {
    let body = JSON.parse(e.body);
    for (let v = e.v; v < SCHEMA; v++) body = migrations[v](body);
    return body;
  } catch { return null; }
}

export class SaveStore {
  private queue: Promise<unknown> = Promise.resolve();
  private kv: KV;
  readonly kind: string;
  constructor(kv: KV, kind: string) { this.kv = kv; this.kind = kind; }

  /** Saves run one at a time, so autosave and a manual save can't interleave. */
  save(slot: string, data: unknown, when: { day: number; minutes: number }): Promise<void> {
    const job = this.queue.then(() => this.write(slot, data, when));
    this.queue = job.catch(() => {});
    return job;
  }

  private async write(slot: string, data: unknown, when: { day: number; minutes: number }) {
    const ptr = (await this.kv.get(`ptr:${slot}`)) as Pointer | undefined;
    const gen = (ptr?.gen ?? 0) + 1;
    const body = JSON.stringify(data);
    const key = `save:${slot}:${gen}`;
    await this.kv.set(key, { v: SCHEMA, crc: crc32(body), body } satisfies Envelope);
    if (!open(await this.kv.get(key))) {
      await this.kv.del(key);
      throw new Error('The save did not verify, so the old one was kept.');
    }
    await this.kv.set(`ptr:${slot}`, { slot, gen, prev: ptr?.gen ?? null, savedAt: Date.now(), ...when } satisfies Pointer);
    if (ptr?.prev != null) await this.kv.del(`save:${slot}:${ptr.prev}`);
  }

  async load(slot: string): Promise<{ data: any; fromBackup: boolean } | null> {
    const ptr = (await this.kv.get(`ptr:${slot}`)) as Pointer | undefined;
    if (!ptr) return null;
    const cur = open(await this.kv.get(`save:${slot}:${ptr.gen}`));
    if (cur) return { data: cur, fromBackup: false };
    const old = ptr.prev == null ? null : open(await this.kv.get(`save:${slot}:${ptr.prev}`));
    return old ? { data: old, fromBackup: true } : null;
  }

  async info(slot: string): Promise<SaveMeta | null> {
    return ((await this.kv.get(`ptr:${slot}`)) as Pointer | undefined) ?? null;
  }
}

export function memoryKV(): KV & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    async get(k) { return structuredClone(data.get(k)); },
    async set(k, v) { data.set(k, structuredClone(v)); },
    async del(k) { data.delete(k); },
  };
}

function localKV(): KV {
  const pre = 'refix:';
  return {
    async get(k) { const s = localStorage.getItem(pre + k); return s ? JSON.parse(s) : undefined; },
    async set(k, v) { localStorage.setItem(pre + k, JSON.stringify(v)); },
    async del(k) { localStorage.removeItem(pre + k); },
  };
}

function idbKV(db: IDBDatabase): KV {
  const run = <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T>((ok, no) => {
    const tx = db.transaction('kv', mode);
    const req = f(tx.objectStore('kv'));
    tx.oncomplete = () => ok(req.result);
    tx.onabort = tx.onerror = () => no(tx.error ?? new Error('IndexedDB write failed'));
  });
  return {
    get: k => run('readonly', s => s.get(k)),
    set: async (k, v) => { await run('readwrite', s => s.put(v, k)); },
    del: async k => { await run('readwrite', s => s.delete(k)); },
  };
}

export async function openStore(): Promise<SaveStore> {
  try {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('refix', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => no(r.error);
      setTimeout(() => no(new Error('timeout')), 4000);
    });
    return new SaveStore(idbKV(db), 'IndexedDB');
  } catch { /* private windows can refuse IndexedDB */ }
  try {
    localStorage.setItem('refix:probe', '1');
    localStorage.removeItem('refix:probe');
    return new SaveStore(localKV(), 'localStorage');
  } catch {
    return new SaveStore(memoryKV(), 'memory');
  }
}
