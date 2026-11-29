// The second copy of the progress in the desktop app: a file that the app
// writes (desktop/main.cjs). If the browser storage was lost or damaged, the
// progress comes back from it. The web version has only the browser storage.
import { getStored } from './stored';

interface BackupBridge {
  save(text: string): boolean;
  load(): Promise<string | null>;
  clear(): boolean;
  log(text: string): void;
}

const bridge = (window as unknown as { zeropyBackup?: BackupBridge }).zeropyBackup;
const KEYS = { progress: 'zeropy:v1', settings: 'zeropy:settings' };
let written = '';

/** Deletes every copy ("Reset my progress"). */
export function clearCopy(): void {
  bridge?.clear();
  written = '';
}

/** A line for the log on this computer (the desktop app only). */
export function logError(text: string): void {
  bridge?.log(text);
}

function save(): void {
  if (!bridge) return;
  const progress = getStored(KEYS.progress);
  if (progress === null) return;
  const text = JSON.stringify({ progress, settings: getStored(KEYS.settings) });
  if (text === written) return;
  if (bridge.save(text)) written = text;
}

/**
 * Keeps the copy up to date. Before that: when there is no progress here but
 * there is a copy, it is put back and the page is loaded again.
 */
export async function keepCopy(onChange: (fn: () => void) => void): Promise<void> {
  if (!bridge) return;
  if (getStored(KEYS.progress) === null) {
    const text = await bridge.load().catch(() => null);
    try {
      const copy = JSON.parse(text ?? 'null') as { progress?: unknown; settings?: unknown } | null;
      // Not if something was saved while the file was read.
      if (copy && typeof copy.progress === 'string' && getStored(KEYS.progress) === null) {
        JSON.parse(copy.progress);
        localStorage.setItem(KEYS.progress, copy.progress);
        if (typeof copy.settings === 'string') localStorage.setItem(KEYS.settings, copy.settings);
        bridge.log('the progress was put back from the copy');
        window.location.reload();
        return;
      }
    } catch {
      // The copy is not good either.
    }
  }
  let timer = 0;
  onChange(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(save, 3000);
  });
  window.addEventListener('pagehide', save);
  window.setTimeout(save, 5000);
}
