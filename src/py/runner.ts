// Main-thread client for the Python worker. Lazy start, timeout, restart.
import type { GuiEvent, GuiResult, PyError, RunRequest, RunResult, ShellRequest, ShellResult, WebRequest, WebResult } from '@/engine/types';
import harnessCode from './harness.py?raw';
import shellCode from './shell.py?raw';
import gpioCode from './gpio.py?raw';
import plotCode from './plot.py?raw';
import serverCode from './server.py?raw';
import concurrencyCode from './concurrency.py?raw';

// The pretend Linux shell, Raspberry Pi, matplotlib, Flask server and the
// pretend threads and asyncio (concurrency.py) extend the harness.
const harness = `${harnessCode}\n${shellCode}\n${gpioCode}\n${plotCode}\n${serverCode}\n${concurrencyCode}`;

export type PyStatus = 'idle' | 'loading' | 'ready' | 'failed';

/** How long a program may run. */
const TIMEOUT_MS = 6000;
/** Above this, Python starts again after the run, to give the memory back. */
const BIG_MEMORY = 400 * 1024 ** 2;
/** How long a package (numpy, Flask) may take to load. It is not run time. */
const LOAD_MS = 90_000;

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let status: PyStatus = 'idle';
let nextId = 1;
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<(s: PyStatus) => void>();

function setStatus(next: PyStatus): void {
  status = next;
  listeners.forEach((fn) => fn(next));
}

export function pyStatus(): PyStatus {
  return status;
}

export function onPyStatus(fn: (s: PyStatus) => void): () => void {
  listeners.add(fn);
  fn(status);
  return () => listeners.delete(fn);
}

/** Starts loading Python. Safe to call many times. */
export function warmPython(): Promise<void> {
  if (ready) return ready;
  setStatus('loading');
  worker?.terminate();
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker = w;
  ready = new Promise<void>((resolve, reject) => {
    const fail = (message: string): void => {
      if (worker !== w || status === 'ready') return;
      setStatus('failed');
      // The next call tries again, with a new worker.
      ready = null;
      reject(new Error(message));
    };
    const onMessage = (event: MessageEvent) => {
      if (event.data.type === 'ready') {
        w.removeEventListener('message', onMessage);
        if (worker === w) setStatus('ready');
        resolve();
      } else if (event.data.type === 'failed') {
        w.removeEventListener('message', onMessage);
        fail(event.data.message);
      }
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', (event) => fail(event.message));
  });
  const indexURL = new URL('pyodide/', document.baseURI).href;
  w.postMessage({ type: 'init', indexURL, harness });
  return ready;
}

function restart(): void {
  worker?.terminate();
  worker = null;
  ready = null;
  setStatus('idle');
  void warmPython().catch(() => undefined);
}

/** Why a call came back without a result of its own. */
type Stop = 'timeout' | 'crash' | 'package';

const STOPPED: Record<Stop, PyError> = {
  timeout: {
    type: 'Timeout',
    message: 'The program ran for more than 6 seconds.',
    line: null,
    traceback: 'Timeout: the program ran for more than 6 seconds and was stopped.',
  },
  // Some programs stop Python itself (a very deep list, os._exit). The
  // worker is then of no use any more: the next run gets a new one.
  crash: {
    type: 'Timeout',
    message: 'Python itself stopped.',
    line: null,
    traceback: 'Python itself stopped, and had to start again. Your code is still here.',
  },
  package: {
    type: 'Timeout',
    message: 'A package could not be loaded.',
    line: null,
    traceback: 'A package that this program imports could not be loaded.',
  },
};

/** One call to the worker. It never rejects once Python has started. */
async function call<T>(fn: string, request: unknown, stopped: (why: Stop) => T): Promise<T> {
  await warmPython();
  const w = worker!;
  const id = nextId++;
  return new Promise<T>((resolve) => {
    let timer = 0;
    const end = (value: T): void => {
      window.clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      resolve(value);
    };
    const broken = (why: Stop): void => {
      end(stopped(why));
      if (worker === w) restart();
    };
    const limit = (ms: number, why: Stop): void => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => broken(why), ms);
    };
    const onError = (): void => broken('crash');
    const onMessage = (event: MessageEvent): void => {
      if (event.data.id !== id) return;
      // Loading a package is not the program's time.
      if (event.data.type === 'loading') limit(LOAD_MS, 'package');
      else if (event.data.type === 'started') limit(TIMEOUT_MS, 'timeout');
      else if (event.data.type === 'package') end(stopped('package'));
      else if (event.data.type === 'result') {
        const result = JSON.parse(event.data.result) as T;
        end(result);
        // Not while a window or a server of the program is open: they live there.
        const open = result as { gui?: unknown; server?: unknown };
        if (fn === 'run' && event.data.memory > BIG_MEMORY && !open.gui && !open.server && worker === w) restart();
      }
      else broken('crash');
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    limit(TIMEOUT_MS, 'timeout');
    w.postMessage({ type: 'run', id, fn, request: JSON.stringify(request) });
  });
}

/** Calls are queued, so results never mix. */
function queued<T>(task: () => Promise<T>): Promise<T> {
  const next = queue.then(task, task);
  queue = next.catch(() => undefined);
  return next;
}

/** Runs learner code. */
export function runPython(request: RunRequest): Promise<RunResult> {
  return queued(() =>
    call<RunResult>('run', request, (why) => ({
      stdout: '',
      error: STOPPED[why],
      vars: [],
      steps: [],
      checks: (request.checks ?? []).map(() => ({ pass: false, case: null, note: null })),
    })),
  );
}

/** One command in the pretend Linux terminal. */
export function runShell(request: ShellRequest): Promise<ShellResult> {
  return queued(() =>
    call<ShellResult>('shell', request, (why) => ({
      out: why === 'timeout' ? 'The command ran for more than 6 seconds and was stopped.\n' : 'The command stopped the terminal. It started again.\n',
      code: 124,
      state: request.state,
      prompt: '',
      clear: false,
      editor: null,
      checks: (request.checks ?? []).map(() => false),
    })),
  );
}

/** A request from the page's browser to the Flask app of the last run. */
export function webRequest(request: WebRequest): Promise<WebResult> {
  return queued(() => call<WebResult>('web_request', request, (why) => ({ status: 0, stdout: '', log: '', error: STOPPED[why] })));
}

/** A click or a key in the window of the last run. */
export function guiEvent(event: GuiEvent): Promise<GuiResult> {
  return queued(() => call<GuiResult>('gui_event', event, (why) => ({ gui: null, stdout: '', error: STOPPED[why] })));
}
