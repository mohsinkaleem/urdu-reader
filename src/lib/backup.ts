/** Everything the app saves lives in localStorage under this prefix: deck, reading progress, preferences. */
const PREFIX = 'urdu-practice:';
const APP = 'urdu-practice';
const VERSION = 1;
const DECK_KEY = 'urdu-practice:deck:v1';
const PROGRESS_KEY = 'urdu-practice:library:v1';

export type Backup = {
  app: typeof APP;
  version: number;
  exportedAt: string;
  /** Raw localStorage values, keyed by their storage key. */
  data: Record<string, string>;
};

type KeyValueStore = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

function appKeys(storage: KeyValueStore): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k?.startsWith(PREFIX)) keys.push(k);
  }
  return keys;
}

export function createBackup(storage: KeyValueStore = localStorage, now = new Date()): Backup {
  const data: Record<string, string> = {};
  for (const k of appKeys(storage)) {
    const v = storage.getItem(k);
    if (v !== null) data[k] = v;
  }
  return { app: APP, version: VERSION, exportedAt: now.toISOString(), data };
}

/** Parse and check a backup file. Throws with a readable message if it isn't one. */
export function parseBackup(text: string): Backup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This file isn’t valid JSON.');
  }
  const b = raw as Partial<Backup> | null;
  if (!b || typeof b !== 'object' || b.app !== APP || typeof b.data !== 'object' || b.data === null) {
    throw new Error('This file isn’t an Urdu Practice backup.');
  }
  if (typeof b.version !== 'number' || b.version > VERSION) {
    throw new Error('This backup was made by a newer version of the app.');
  }
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(b.data)) {
    if (!k.startsWith(PREFIX) || typeof v !== 'string') throw new Error(`Unexpected entry “${k}” in backup.`);
    data[k] = v;
  }
  for (const k of [DECK_KEY, PROGRESS_KEY]) {
    if (k in data) {
      try {
        JSON.parse(data[k]);
      } catch {
        throw new Error('The backup is damaged: saved data can’t be read.');
      }
    }
  }
  return { app: APP, version: b.version, exportedAt: String(b.exportedAt ?? ''), data };
}

/** Replace all saved app data with the backup's. */
export function restoreBackup(backup: Backup, storage: KeyValueStore = localStorage): void {
  for (const k of appKeys(storage)) storage.removeItem(k);
  for (const [k, v] of Object.entries(backup.data)) storage.setItem(k, v);
}

export function summarize(backup: Backup): { cards: number; read: number } {
  const count = (key: string, test: (v: unknown) => boolean) => {
    try {
      return Object.values(JSON.parse(backup.data[key] ?? '{}') as Record<string, unknown>).filter(test).length;
    } catch {
      return 0;
    }
  };
  return {
    cards: count(DECK_KEY, () => true),
    read: count(PROGRESS_KEY, (p) => Boolean((p as { read?: boolean })?.read)),
  };
}

export function backupFileName(now = new Date()): string {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `urdu-practice-backup-${d}.json`;
}
