import { useRef, useState } from 'react';
import { backupFileName, createBackup, parseBackup, restoreBackup, summarize } from '../lib/backup';

export function BackupPanel() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const download = () => {
    const blob = new Blob([JSON.stringify(createBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName();
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const restore = async (file: File) => {
    setError(null);
    try {
      const backup = parseBackup(await file.text());
      const { cards, read } = summarize(backup);
      const when = backup.exportedAt ? ` from ${new Date(backup.exportedAt).toLocaleString()}` : '';
      const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
      const ok = window.confirm(
        `Restore this backup${when}?\n\n${plural(cards, 'word')} in the deck, ${plural(read, 'passage')} read.\n\nThis replaces everything saved in this browser.`,
      );
      if (!ok) return;
      restoreBackup(backup);
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t read that file.');
    }
  };

  return (
    <section className="backup">
      <div>
        <h2>Backup</h2>
        <p className="muted">
          Your deck and reading progress are saved only in this browser. Download a backup to keep them safe or move them to
          another device.
        </p>
        {error && <p className="backup-error">{error}</p>}
      </div>
      <div className="backup-actions">
        <button className="btn btn-soft" onClick={download}>
          Download backup
        </button>
        <button className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
          Restore…
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void restore(f);
          }}
        />
      </div>
    </section>
  );
}
