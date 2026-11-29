/// <reference lib="webworker" />
// Runs Python (Pyodide) off the main thread. One request at a time.

interface PyodideLike {
  runPython(code: string): unknown;
  loadPackage(names: string | string[]): Promise<unknown>;
  loadedPackages: Record<string, string>;
  globals: { get(name: string): (arg: string) => string };
}

type Incoming =
  | { type: 'init'; indexURL: string; harness: string }
  | { type: 'run'; id: number; request: string; fn?: 'run' | 'gui_event' | 'shell' | 'web_request' };

let pyodide: PyodideLike | null = null;
let runFn: ((request: string) => string) | null = null;
// A click in a window of the last run (pretend tkinter).
let guiFn: ((request: string) => string) | null = null;
// One command of the pretend Linux terminal (shell.py).
let shellFn: ((request: string) => string) | null = null;
// A request from the page's browser to the Flask app of the last run (server.py).
let webFn: ((request: string) => string) | null = null;

/**
 * Packages that are not in the Python core, but next to it in public/pyodide
 * (scripts/copy-pyodide.mjs). Each is loaded the first time a program
 * imports it, so lessons without it do not wait for it.
 */
const EXTRA: Record<string, RegExp> = {
  numpy: /(^|\n)[ \t]*(import[ \t]+numpy\b|from[ \t]+numpy\b)/,
  flask: /(^|\n)[ \t]*(import[ \t]+flask\b|from[ \t]+flask\b)/,
};
const loaded = new Set<string>();

/** All the Python of a request: the program, the code that runs before it
 * (setup), and its other files. Any of them can import a package. */
function codeOf(request: string): string {
  try {
    const r = JSON.parse(request) as {
      code?: string;
      sources?: Record<string, string>;
      cases?: { setup?: string; files?: Record<string, string> }[];
    };
    const files = (r.cases ?? []).flatMap((c) => [c.setup ?? '', ...Object.entries(c.files ?? {}).map(([name, text]) => (name.endsWith('.py') ? text : ''))]);
    return [r.code ?? '', ...Object.values(r.sources ?? {}), ...files].join('\n');
  } catch {
    return '';
  }
}

/** Loads the packages that a request needs. False when one could not be loaded. */
async function loadExtras(request: string, onLoad: () => void): Promise<boolean> {
  if (!pyodide) return true;
  const code = codeOf(request);
  for (const [name, pattern] of Object.entries(EXTRA)) {
    if (loaded.has(name) || !pattern.test(code)) continue;
    onLoad();
    await pyodide.loadPackage(name).catch(() => undefined);
    // loadPackage only prints a message when the file does not come (offline).
    if (!Object.keys(pyodide.loadedPackages).some((p) => p.toLowerCase() === name)) return false;
    loaded.add(name);
  }
  return true;
}

async function init(indexURL: string, harness: string): Promise<void> {
  const mod = (await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`)) as {
    loadPyodide(options: { indexURL: string }): Promise<PyodideLike>;
  };
  pyodide = await mod.loadPyodide({ indexURL });
  pyodide.runPython(harness);
  runFn = pyodide.globals.get('run');
  guiFn = pyodide.globals.get('gui_event');
  shellFn = pyodide.globals.get('shell');
  webFn = pyodide.globals.get('web_request');
}

self.onmessage = async (event: MessageEvent<Incoming>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    try {
      await init(msg.indexURL, msg.harness);
      self.postMessage({ type: 'ready' });
    } catch (error) {
      self.postMessage({ type: 'failed', message: String(error) });
    }
    return;
  }
  if (msg.type === 'run') {
    try {
      if (msg.fn === 'run' || msg.fn === undefined) {
        const ok = await loadExtras(msg.request, () => self.postMessage({ type: 'loading', id: msg.id }));
        if (!ok) {
          self.postMessage({ type: 'package', id: msg.id });
          return;
        }
      }
      self.postMessage({ type: 'started', id: msg.id });
      const fn = msg.fn === 'gui_event' ? guiFn : msg.fn === 'shell' ? shellFn : msg.fn === 'web_request' ? webFn : runFn;
      const result = fn!(msg.request);
      self.postMessage({ type: 'result', id: msg.id, result });
    } catch (error) {
      self.postMessage({ type: 'crash', id: msg.id, message: String(error) });
    }
  }
};
