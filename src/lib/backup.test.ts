import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup, summarize } from './backup';

function fakeStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

const deck = JSON.stringify({ کتاب: { urdu: 'کتاب' }, قلم: { urdu: 'قلم' } });
const progress = JSON.stringify({ a: { read: true }, b: { score: 2 } });

describe('backup', () => {
  it('round-trips app data and ignores other keys', () => {
    const src = fakeStorage({
      'urdu-practice:deck:v1': deck,
      'urdu-practice:library:v1': progress,
      'urdu-practice:theme': '"dark"',
      'other-app': 'x',
    });
    const backup = parseBackup(JSON.stringify(createBackup(src)));
    expect(Object.keys(backup.data).sort()).toEqual([
      'urdu-practice:deck:v1',
      'urdu-practice:library:v1',
      'urdu-practice:theme',
    ]);
    expect(summarize(backup)).toEqual({ cards: 2, read: 1 });

    const dest = fakeStorage({ 'urdu-practice:reader:size': '2', 'other-app': 'y' });
    restoreBackup(backup, dest);
    expect(dest.dump()).toEqual({ ...backup.data, 'other-app': 'y' });
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('not json')).toThrow(/valid JSON/);
    expect(() => parseBackup('{"app":"something-else","version":1,"data":{}}')).toThrow(/isn’t an Urdu Practice backup/);
    expect(() => parseBackup('{"app":"urdu-practice","version":99,"data":{}}')).toThrow(/newer version/);
    expect(() => parseBackup('{"app":"urdu-practice","version":1,"data":{"evil":"x"}}')).toThrow(/Unexpected entry/);
    expect(() =>
      parseBackup('{"app":"urdu-practice","version":1,"data":{"urdu-practice:deck:v1":"{broken"}}'),
    ).toThrow(/damaged/);
  });
});
