// Editor + Run button + output + error card. Shared by demo and exercise.
import type { CodeEditor } from '@/editor/editor';
import { place } from '@/kit/motion';
import { explainError } from '@/py/errors';
import { guiEvent, onPyStatus, webRequest } from '@/py/runner';
import type { ChartFigure, GuiEvent, GuiTree, PyError, RunResult, ServerInfo, WebRequest, WebResult } from '../types';
import { createBrowser } from './browser';
import type { MiniBrowser } from './browser';
import { drawChart } from './chart';
import { createGuiWindow } from './gui-window';
import type { GuiWindow } from './gui-window';
import { button, h, icon } from '../ui';

export interface Workbench {
  el: HTMLElement;
  frame: HTMLElement;
  run(): void;
  /** The result is there and only its picture still plays: Run can be pressed again. */
  release(): void;
  /**
   * Runs a program that may call input(). Each time the program needs an
   * answer, the learner types it and the program runs again from the start
   * with all answers so far. Returns null when the learner stops.
   */
  interact(
    run: (stdin: string[], seed: number) => Promise<RunResult>,
  ): Promise<{ result: RunResult; stdin: string[] } | null>;
  setOutput(text: string): void;
  /** Shows the window of a tkinter program; its clicks run the program's code. */
  setWindow(tree?: GuiTree | null): void;
  /** Shows the charts of a program that used matplotlib.pyplot. */
  setCharts(figures?: ChartFigure[] | null): void;
  /** Shows a browser for the Flask app of a program that called app.run(). */
  setServer(info?: ServerInfo | null): void;
  /** Shows the files in the folder after a run (or the starting files). */
  setFiles(files?: Record<string, string>): void;
  showError(error: PyError | null): void;
  markLine(line: number | null, kind?: 'run' | 'error'): void;
  /** Marks the line of an error, in the tab of its file. Null clears the mark. */
  markError(error: PyError | null): void;
  /** The code of main.py. */
  getCode(): string;
  setCode(code: string): void;
  /** The other files of the program (the tabs after main.py), with their texts now. */
  getSources(): Record<string, string>;
  /** The words after `python main.py` in the command field (a command-line program). */
  getArgv(): string[] | undefined;
  /** Shows the exit code of sys.exit() next to the output (nothing for 0). */
  setExitCode(code?: number): void;
  setSources(texts: Record<string, string>): void;
  dispose(): void;
}

export interface WorkbenchOptions {
  code: string;
  onRun: (code: string) => Promise<void>;
  onEdit?: () => void;
  /** Hide the code: the learner can only run the program. */
  sealed?: boolean;
  runLabel?: string;
  /** More room for the editor: for programs that grow over several steps. */
  tall?: boolean;
  /** Files in the folder before each run. */
  files?: Record<string, string>;
  /** More files of the program, each in a tab after main.py (a project). */
  sources?: { name: string; code: string }[];
  /** A command-line program: a field for the words after `python main.py`. */
  argv?: string[];
  /** The learner may add and delete files (the playground). */
  manageFiles?: {
    /** Asks before a file is deleted. */
    confirmRemove: (name: string) => Promise<boolean>;
    /** Called with the names of the other files after each change. */
    onChange: (names: string[]) => void;
  };
}

/** Names that would hide a module of Python's own library. */
const OWN_MODULES = new Set(
  'math random json os sys time datetime string re csv collections itertools functools pathlib statistics turtle tkinter typing copy calendar decimal fractions secrets sqlite3 logging unittest pytest abc enum dataclasses heapq bisect operator textwrap shutil glob array struct hashlib base64 urllib http socket threading queue io pprint timeit inspect types warnings ast builtins bisect codecs contextlib difflib errno fnmatch gc gettext html importlib ipaddress keyword linecache locale mimetypes numbers pickle platform posixpath reprlib select signal stat tempfile token tokenize traceback unicodedata uuid weakref xml zipfile zlib numpy flask requests matplotlib gpiozero pandas sklearn js pyodide'.split(' '),
);
/** Words of Python itself: `import class` is a syntax error. */
const KEYWORDS = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' '));
const MAX_FILES = 6;

/** Why a new file name cannot be used, or null when it is fine. */
export function badFileName(name: string, taken: string[]): string | null {
  if (!/^[A-Za-z_][A-Za-z0-9_]*\.py$/.test(name)) return 'Use letters, digits and _ only, and start with a letter: for example helpers.py.';
  if (name === MAIN || taken.includes(name)) return `There is already a file ${name}.`;
  if (KEYWORDS.has(name.slice(0, -3))) return `${name.slice(0, -3)} is a word of Python, so it cannot be imported. Choose another name.`;
  if (OWN_MODULES.has(name.slice(0, -3))) return `${name} would hide the module ${name.slice(0, -3)}. Choose another name.`;
  return null;
}

/** A command line as words, like a shell: "a b" and 'a b' are one word. */
export function splitArgs(text: string): string[] {
  const words: string[] = [];
  const pattern = /"([^"]*)"|'([^']*)'|(\S+)/g;
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) words.push(m[1] ?? m[2] ?? m[3]);
  return words;
}

/** The words as the learner would type them: a word with a space gets quotes. */
export function joinArgs(words: string[]): string {
  return words.map((w) => (w === '' || /\s/.test(w) ? `"${w}"` : w)).join(' ');
}

const MAIN = 'main.py';

export function createWorkbench(options: WorkbenchOptions): Workbench {
  let editor: CodeEditor | null = null;
  let busy = false;
  let runs = 0;
  let disposed = false;
  let pending = options.code.trimEnd();
  // The tabs: main.py first, then the other files. A file keeps its own text
  // and undo history in the editor; this is the text before it was shown.
  const startText = new Map<string, string>([[MAIN, pending], ...(options.sources ?? []).map((s): [string, string] => [s.name, s.code.trimEnd()])]);
  const tabNames = [...startText.keys()];
  let current = MAIN;
  const manage = options.sealed ? undefined : options.manageFiles;

  const status = h('span', { class: 'bench-status', 'aria-live': 'polite' });
  const runButton = button(options.runLabel ?? 'Run', { kind: 'primary', small: true, icon: 'play', onClick: () => run() });
  runButton.title = options.sealed ? 'Run the program' : 'Run the code (Ctrl + Enter)';
  const mount = options.sealed
    ? h(
        'div',
        { class: 'bench-sealed' },
        icon('lock', 22),
        h('span', null, 'The code of this program is hidden. You will write it yourself.'),
      )
    : h('div', { class: 'bench-editor' }, h('pre', { class: 'bench-placeholder' }, pending));
  const out = h('pre', { class: 'out-text', 'aria-label': 'Output of the program' });
  const outLabel = h('div', { class: 'out-label' }, 'Output');
  // A command-line program: the learner types the words after the program name.
  const argField = options.argv
    ? h('input', {
        class: 'bench-args',
        type: 'text',
        autocomplete: 'off',
        spellcheck: 'false',
        value: joinArgs(options.argv),
        'aria-label': 'The words after python main.py',
      })
    : null;
  argField?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') run();
  });
  const commandRow = argField
    ? h('label', { class: 'bench-command' }, h('span', { class: 'bench-prompt' }, '> python main.py'), argField)
    : null;
  const inputSlot = h('div', { class: 'out-input-slot' });
  let cancelAsk: (() => void) | null = null;
  const errorSlot = h('div', { class: 'bench-error', 'aria-live': 'polite' });
  const filesSlot = h('div', { class: 'bench-files-slot', 'aria-live': 'polite' });
  const windowSlot = h('div', { class: 'bench-window-slot' });
  const chartsSlot = h('div', { class: 'bench-charts', 'aria-live': 'polite' });
  const serverSlot = h('div', { class: 'bench-server-slot' });
  let gui: GuiWindow | null = null;
  let browser: MiniBrowser | null = null;
  let printed = '';
  const frame = h(
    'div',
    { class: 'bench-frame' },
    h('div', { class: 'bench-bar' }, fileTabs(), status, runButton),
    mount,
  );
  const el = h(
    'div',
    { class: `bench${options.sealed ? ' is-sealed' : ''}${options.tall ? ' is-tall' : ''}` },
    frame,
    windowSlot,
    serverSlot,
    chartsSlot,
    h('div', { class: 'bench-out' }, commandRow, outLabel, out, inputSlot),
    filesSlot,
    errorSlot,
  );
  setOutput('');
  setFiles();

  /** The name of the file, or a tab for each file of the program. */
  function fileTabs(): HTMLElement {
    if (tabNames.length === 1 && !manage) return h('span', { class: 'bench-file' }, icon('file', 14), MAIN);
    const tabs = tabNames.map((name) => {
      const tab = h('button', { type: 'button', class: 'bench-tab', role: 'tab', 'aria-selected': String(name === current) }, name);
      tab.addEventListener('click', () => showTab(name));
      if (!manage || name === MAIN) return tab;
      const remove = h('button', { type: 'button', class: 'bench-tab-x', 'aria-label': `Delete ${name}`, title: `Delete ${name}` }, icon('close', 12));
      remove.addEventListener('click', () => void removeFile(name));
      return h('span', { class: 'bench-tab-pair' }, tab, remove);
    });
    const row = h('div', { class: 'bench-tabs', role: 'tablist', 'aria-label': 'Files of the program' }, ...tabs);
    if (!manage) return row;
    const add = h(
      'button',
      { type: 'button', class: 'bench-add', title: 'Add a file that main.py can import', 'aria-label': 'New file' },
      icon('plus', 12),
      h('span', { class: 'bench-add-label' }, 'New file'),
    );
    add.addEventListener('click', () => askName(add));
    if (tabNames.length > MAX_FILES) {
      add.disabled = true;
      add.title = `At most ${MAX_FILES} more files`;
    }
    return h('div', { class: 'bench-files-row' }, row, add);
  }

  function redrawTabs(): void {
    frame.querySelector('.bench-bar')?.firstElementChild?.replaceWith(fileTabs());
  }

  function say(text: string, bad = false): void {
    status.textContent = text;
    status.classList.toggle('is-bad', bad);
  }

  /** A field in place of the button: Enter adds the file, Esc cancels. */
  function askName(add: HTMLElement): void {
    const field = h('input', {
      class: 'bench-newfile',
      type: 'text',
      autocomplete: 'off',
      spellcheck: 'false',
      placeholder: 'helpers.py',
      'aria-label': 'Name of the new file',
    }) as HTMLInputElement;
    add.replaceWith(field);
    field.focus();
    let closed = false;
    const close = (): void => {
      if (closed) return;
      closed = true;
      redrawTabs();
    };
    field.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        say('');
        close();
        return;
      }
      if (event.key !== 'Enter') return;
      event.preventDefault();
      let name = field.value.trim();
      if (name && !name.endsWith('.py')) name += '.py';
      const why = badFileName(name, tabNames);
      if (why) return say(why, true);
      say('');
      closed = true;
      addFile(name, '');
      showTab(name);
      editor?.focus();
    });
    field.addEventListener('blur', () => {
      if (!closed) say('');
      close();
    });
  }

  function addFile(name: string, code: string): void {
    tabNames.push(name);
    startText.set(name, code);
    redrawTabs();
    manage?.onChange(tabNames.slice(1));
  }

  async function removeFile(name: string): Promise<void> {
    if (!manage || !(await manage.confirmRemove(name))) return;
    if (current === name) showTab(MAIN);
    tabNames.splice(tabNames.indexOf(name), 1);
    startText.delete(name);
    editor?.forget(name);
    redrawTabs();
    manage.onChange(tabNames.slice(1));
  }

  function showTab(name: string): void {
    if (name === current || !tabNames.includes(name) || !editor) return;
    current = name;
    editor.switchTo(name, startText.get(name) ?? '');
    frame.querySelectorAll<HTMLElement>('.bench-tab').forEach((tab) => {
      const on = tab.textContent === name;
      tab.setAttribute('aria-selected', String(on));
      // A narrow screen scrolls the row of tabs: keep the shown one in view.
      const row = tab.closest<HTMLElement>('.bench-tabs');
      if (on && row) row.scrollLeft = Math.max(0, tab.offsetLeft - row.offsetLeft - 8);
    });
  }

  function textOf(name: string): string {
    return editor?.valueOf(name) ?? startText.get(name) ?? '';
  }

  const stopStatus = onPyStatus((s) => {
    status.textContent =
      s === 'loading' ? 'Python is starting…' : s === 'failed' ? 'Python could not start. Reload the page.' : '';
    status.classList.toggle('is-bad', s === 'failed');
  });

  void import('@/editor/editor').then((m) => {
    if (disposed || options.sealed) return;
    mount.replaceChildren();
    editor = m.createEditor(mount, {
      doc: pending,
      label: 'Python code editor. Tab indents a line. To leave the editor, press Esc, then Tab.',
      onRun: () => run(),
      onChange: () => options.onEdit?.(),
    });
  });

  function setBusy(on: boolean): void {
    busy = on;
    runButton.disabled = on;
    frame.classList.toggle('is-busy', on);
  }

  function run(): void {
    if (busy) return;
    const mine = ++runs;
    setBusy(true);
    options
      .onRun(getCode())
      .catch((error) => {
        console.error(error);
        setOutput('');
        status.textContent = 'Something went wrong. Try again.';
      })
      .finally(() => {
        // Not for an older run whose picture was still playing.
        if (mine === runs) setBusy(false);
      });
  }

  /** Shows a field under the output and waits for one answer. */
  function ask(): Promise<string | null> {
    return new Promise((resolve) => {
      const field = h('input', {
        class: 'out-field',
        type: 'text',
        autocomplete: 'off',
        spellcheck: 'false',
        'aria-label': 'Your answer for the program',
      });
      const finish = (value: string | null): void => {
        inputSlot.replaceChildren();
        cancelAsk = null;
        resolve(value);
      };
      field.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') finish(field.value);
      });
      cancelAsk = () => finish(null);
      const row = h(
        'div',
        { class: 'out-input' },
        h('span', { class: 'out-input-label' }, 'The program waits. Type your answer:'),
        field,
        button('Enter', { kind: 'primary', small: true, onClick: () => finish(field.value) }),
        button('Stop', { kind: 'ghost', small: true, onClick: () => finish(null) }),
      );
      inputSlot.replaceChildren(row);
      place(row);
      field.focus();
      row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  async function interact(
    runWith: (stdin: string[], seed: number) => Promise<RunResult>,
  ): Promise<{ result: RunResult; stdin: string[] } | null> {
    const stdin: string[] = [];
    // One seed for all re-runs of this run: random numbers stay the same
    // while the learner answers, and change with the next press of Run.
    const seed = Math.floor(Math.random() * 2 ** 31);
    for (;;) {
      const result = await runWith(stdin, seed);
      if (disposed) return null;
      // A program that asks without end is stopped after 30 answers.
      if (!result.error?.needsInput || stdin.length >= 30) return { result, stdin };
      setOutput(result.stdout);
      showError(null);
      const answer = await ask();
      if (answer === null || disposed) return null;
      stdin.push(answer);
    }
  }

  function getCode(): string {
    return editor ? textOf(MAIN) : pending;
  }

  function getSources(): Record<string, string> {
    return Object.fromEntries(tabNames.slice(1).map((name) => [name, textOf(name)]));
  }

  /** Replaces the text of some files; the shown tab stays. */
  function setText(name: string, code: string): void {
    if (!editor) {
      startText.set(name, code);
      if (name === MAIN) pending = code;
      return;
    }
    const back = current;
    showTab(name);
    if (current === name) editor.setValue(code);
    else startText.set(name, code);
    showTab(back);
  }

  function setOutput(text: string): void {
    printed = text;
    out.textContent = text;
    out.classList.toggle('is-empty', text === '');
    if (text === '') out.textContent = 'Nothing printed yet.';
    // Long output: keep the newest lines in view.
    out.scrollTop = out.scrollHeight;
  }

  /** The window of a tkinter program. A click runs its callback in Python. */
  function setWindow(tree?: GuiTree | null): void {
    if (!tree) {
      gui?.update(null);
      return;
    }
    if (!gui) {
      gui = createGuiWindow((event) => void onGuiEvent(event));
      windowSlot.append(gui.el);
    }
    gui.update(tree, true);
  }

  function setCharts(figures?: ChartFigure[] | null): void {
    chartsSlot.replaceChildren(...(figures ?? []).map((fig) => drawChart(fig)));
    if (figures?.length) place(chartsSlot.children);
  }

  function setServer(info?: ServerInfo | null): void {
    if (!info?.served) {
      serverSlot.replaceChildren();
      browser = null;
      return;
    }
    if (!browser) {
      browser = createBrowser((request) => onWebRequest(request));
      serverSlot.append(browser.el);
      place(browser.el);
    }
    browser.start(info);
  }

  /** A request of the browser. The server log and the prints of the app go to the output. */
  async function onWebRequest(request: WebRequest): Promise<WebResult | null> {
    // Not blocked while a run is busy: the browser opens its first page at the
    // end of a run, and the runner's queue keeps runs and requests in order.
    if (disposed) return null;
    const result = await webRequest(request);
    if (disposed) return null;
    const more = `${result.stdout}${result.log ? `${result.log}\n` : ''}`;
    if (more) setOutput(printed + (printed && !printed.endsWith('\n') ? '\n' : '') + more);
    showError(result.error);
    return result;
  }

  async function onGuiEvent(event: GuiEvent): Promise<void> {
    if (busy || disposed) return;
    const result = await guiEvent(event);
    if (disposed) return;
    gui?.update(result.gui);
    if (result.stdout) setOutput(printed + result.stdout);
    showError(result.error);
    if (result.files) setFiles(result.files);
  }

  /**
   * The folder of the program: each file with its text. A file that the run
   * made or changed is marked, so the learner sees what the code did.
   */
  function setFiles(files?: Record<string, string>): void {
    const start = options.files ?? {};
    const now = files ?? start;
    // The files of the program are in the tabs, not in this list.
    const names = [...new Set([...Object.keys(now), ...(files ? Object.keys(start) : [])])].filter((name) => tabNames.length === 1 || !tabNames.includes(name));
    if (names.length === 0) {
      filesSlot.replaceChildren();
      return;
    }
    const cards = names.map((name) => {
      const gone = !(name in now);
      const mark = gone ? 'deleted' : !(name in start) ? 'new' : start[name] !== now[name] ? 'changed' : '';
      const text = gone ? '' : now[name];
      return h(
        'div',
        { class: `file-card${mark ? ` is-${mark}` : ''}` },
        h('div', { class: 'file-head' }, icon('file', 15), h('span', { class: 'file-name' }, name), mark ? h('span', { class: 'file-mark' }, mark) : null),
        gone ? null : h('pre', { class: `file-text${text === '' ? ' is-empty' : ''}` }, text === '' ? '(empty file)' : text),
      );
    });
    filesSlot.replaceChildren(
      h('div', { class: 'bench-files' }, h('div', { class: 'out-label' }, 'Files in the folder'), h('div', { class: 'file-list' }, ...cards)),
    );
  }

  function showError(error: PyError | null): void {
    if (!error) {
      errorSlot.replaceChildren();
      return;
    }
    const info = explainError(error);
    const card = h(
      'div',
      { class: 'errcard' },
      h('div', { class: 'errcard-head' }, icon('cross', 16), h('strong', null, error.type === 'Timeout' ? `${info.where}: the program was stopped` : `${info.where}: ${error.type}`)),
      h('p', null, info.what, ' ', info.tryThis),
      h('div', { class: 'errcard-label' }, 'Message from Python. Read the last line first.'),
      h('pre', { class: 'traceback' }, error.traceback),
    );
    errorSlot.replaceChildren(card);
    place(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  return {
    el,
    frame,
    run,
    release: () => setBusy(false),
    interact,
    setOutput,
    setWindow,
    setCharts,
    setServer,
    setFiles,
    showError,
    getCode,
    getSources,
    getArgv: () => (argField ? splitArgs((argField as HTMLInputElement).value) : undefined),
    setExitCode(code) {
      outLabel.textContent = code ? `Output (exit code ${code})` : 'Output';
    },
    markLine(line, kind) {
      // Traced lines and errors of the run are lines of main.py.
      if (line !== null && current !== MAIN) showTab(MAIN);
      editor?.markLine(line, kind);
    },
    markError(error) {
      editor?.clearMarks();
      const file = error?.at?.file;
      if (file && file !== MAIN && tabNames.includes(file)) {
        showTab(file);
        editor?.markLine(error?.at?.line ?? null, 'error');
        return;
      }
      if (error?.line) showTab(MAIN);
      editor?.markLine(error?.line ?? null, 'error');
    },
    setCode(code) {
      pending = code;
      setText(MAIN, code);
    },
    setSources(texts) {
      for (const [name, code] of Object.entries(texts)) if (tabNames.includes(name)) setText(name, code);
    },
    dispose() {
      disposed = true;
      cancelAsk?.();
      stopStatus();
      editor?.destroy();
    },
  };
}
