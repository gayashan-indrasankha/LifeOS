'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Loader2, Upload } from 'lucide-react';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Button } from '@/components/ui/button';

const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export function BackupImport() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceButton = useRef<HTMLButtonElement>(null);
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [summary, setSummary] = useState<{ exportedAt: string; count: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  async function selectFile(selected: File | undefined) {
    setFile(null);
    setSummary(null);
    setError(null);
    setSuccess(null);
    if (!selected) return;
    if (selected.size > MAX_BACKUP_BYTES) {
      setError('Choose a backup smaller than 25 MB.');
      return;
    }
    try {
      const data: unknown = JSON.parse(await selected.text());
      if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error();
      const backup = data as Record<string, unknown>;
      if (
        (backup.schemaVersion !== 1 && backup.schemaVersion !== 2) ||
        typeof backup.exportedAt !== 'string' ||
        !Number.isFinite(Date.parse(backup.exportedAt))
      )
        throw new Error();
      const count = Object.values(backup).reduce<number>(
        (total, value) => total + (Array.isArray(value) ? value.length : 0),
        0,
      );
      setFile(selected);
      setSummary({ exportedAt: new Date(backup.exportedAt).toLocaleString(), count });
    } catch {
      setError('This does not look like a LifeOS backup file.');
    }
  }

  async function importFile(mode: 'merge' | 'replace') {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      let body: Blob = file;
      let contentType = 'application/json';
      if (file.size > MAX_UPLOAD_BYTES) {
        if (typeof CompressionStream === 'undefined') {
          throw new Error('This device cannot compress a large backup for upload.');
        }
        body = await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob();
        contentType = 'application/gzip';
        if (body.size > MAX_UPLOAD_BYTES) {
          if (window.location.protocol === 'http:') {
            body = file;
            contentType = 'application/json';
          } else {
            throw new Error(
              'This backup is still too large for the cloud upload limit. Your data was not changed.',
            );
          }
        }
      }
      const response = await fetch(mode === 'merge' ? '/api/import/merge' : '/api/import', {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body,
      });
      const result = (await response.json()) as {
        error?: string;
        importedRecords?: number;
        added?: number;
        alreadyPresent?: number;
        settingsKept?: boolean;
      };
      if (!response.ok) throw new Error(result.error || 'Import failed.');
      setSuccess(
        mode === 'merge'
          ? `Added ${result.added} records. ${result.alreadyPresent} matching records were already here.${result.settingsKept ? ' Your current settings were kept.' : ''}`
          : `Restored ${result.importedRecords} records. Your data is ready to use.`,
      );
      setFile(null);
      setSummary(null);
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Import failed. Your existing data was kept.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Restore a backup</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Bring in a LifeOS backup from another device or account.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          className="shrink-0"
        >
          <Upload aria-hidden="true" className="size-4" />
          {file ? 'Choose another file' : 'Choose backup file'}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          tabIndex={-1}
          disabled={busy}
          onClick={(event) => {
            event.currentTarget.value = '';
          }}
          onChange={(event) => void selectFile(event.target.files?.[0])}
        />
      </div>

      {file && summary && (
        <div className="mt-4 rounded-xl border p-4 text-sm">
          <p className="truncate font-semibold" title={file.name}>
            {file.name}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            Exported {summary.exportedAt} · {summary.count} records
          </p>
          <p className="mt-3 max-w-2xl leading-6 text-muted-foreground">
            Adding keeps everything you have and skips records that are already here. If a record
            conflicts, nothing is imported. Replacing swaps all your current data for the backup.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button type="button" onClick={() => void importFile('merge')} disabled={busy}>
              {busy && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              Add without replacing
            </Button>
            <Button
              ref={replaceButton}
              type="button"
              variant="outline"
              onClick={() => setConfirmingReplace(true)}
              disabled={busy}
              className="text-destructive hover:text-destructive"
            >
              Replace data and restore
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setFile(null);
                setSummary(null);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmingReplace}
        onOpenChange={setConfirmingReplace}
        title="Replace all your data?"
        description="Your habits, check-ins, tasks, goals, journal, meals and settings are swapped for the ones in this backup. Your sign-in stays the same. Download a backup first if you may need the current data."
        confirmLabel="Replace my data"
        pendingLabel="Restoring…"
        returnFocusTo={replaceButton}
        onConfirm={async () => {
          await importFile('replace');
          return {};
        }}
      />
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm font-medium text-success">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
          {success}
        </p>
      )}
    </div>
  );
}
