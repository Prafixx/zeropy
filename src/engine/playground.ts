// Playground: free code with the moving picture. Nothing is checked, and
// the code stays on the device (it goes into the progress file too).
// main.py can import more files of the learner (New file in the tab row).
import { place } from '@/kit/motion';
import { confirmDialog } from './dialog';
import { renderDemo } from './steps/demo';
import type { StepContext } from './steps/context';
import { deleteCode, loadCode, saveCode } from './store';
import type { DemoStep } from './types';
import { button, h } from './ui';

const STARTER = `# Change anything, then press Run.
name = "Ada"
apples = 3
pears = 5
fruit = apples + pears
print(name, "has", fruit, "pieces of fruit.")
`;

const ID = 'playground';
/** The names of the other files, as JSON (main.py is saved as "main"). */
const LIST = 'files';
const fileKey = (name: string): string => `file@${name}`;

const quietContext: StepContext = {
  lesson: undefined as never,
  dock: { primary: () => undefined, note: () => undefined },
  done: () => undefined,
  objective: () => undefined,
  grade: () => undefined,
};

function savedNames(): string[] {
  try {
    const names: unknown = JSON.parse(loadCode(ID, LIST) ?? '[]');
    return Array.isArray(names) ? names.filter((n): n is string => typeof n === 'string') : [];
  } catch {
    return [];
  }
}

export function mountPlayground(root: HTMLElement): () => void {
  let dispose = mount(root);
  function mount(target: HTMLElement): () => void {
    const step: DemoStep = {
      type: 'demo',
      id: 'playground',
      objective: '',
      title: 'Playground',
      visual: 'variables',
      intro: '',
      code: loadCode(ID, 'main') ?? STARTER,
      experiments: [],
    };
    const view = renderDemo(step, quietContext, {
      sources: savedNames().map((name) => ({ name, code: loadCode(ID, fileKey(name)) ?? '' })),
      onEdit: (code, sources) => {
        saveCode(ID, 'main', code);
        for (const [name, text] of Object.entries(sources)) saveCode(ID, fileKey(name), text);
      },
      manageFiles: {
        confirmRemove: (name) =>
          confirmDialog({
            title: `Delete ${name}?`,
            body: `The file ${name} and its code are deleted. main.py can no longer import it.`,
            confirm: 'Delete the file',
            danger: true,
          }),
        onChange: (names) => {
          for (const old of savedNames()) if (!names.includes(old)) deleteCode(ID, fileKey(old));
          for (const name of names) if (loadCode(ID, fileKey(name)) === undefined) saveCode(ID, fileKey(name), '');
          saveCode(ID, LIST, JSON.stringify(names));
        },
      },
    });
    const reset = button('Start again', {
      kind: 'ghost',
      onClick: async () => {
        const ok = await confirmDialog({
          title: 'Start again?',
          body: 'Your code and your other files in the playground are deleted, and the example comes back.',
          confirm: 'Delete my code',
          danger: true,
        });
        if (!ok) return;
        for (const name of savedNames()) deleteCode(ID, fileKey(name));
        deleteCode(ID, LIST);
        saveCode(ID, 'main', STARTER);
        dispose();
        dispose = mount(target);
      },
    });
    const body = h(
      'div',
      { class: 'step-body playground' },
      h('h1', { class: 'display' }, 'Playground'),
      h(
        'p',
        { class: 'lead playground-lead', 'data-enter': true },
        'Write any Python and press Run. Nothing is checked, and your code is saved.',
      ),
      view.el,
    );

    target.replaceChildren(
      h(
        'div',
        { class: 'player' },
        h('main', { class: 'player-main', tabindex: '0' }, body),
        h('footer', { class: 'dock' }, h('div', { class: 'dock-note' }), reset),
      ),
    );
    place(body.querySelectorAll('[data-enter]'));
    view.entered?.();
    return () => view.dispose?.();
  }
  return () => dispose();
}
