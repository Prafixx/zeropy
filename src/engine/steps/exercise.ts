// Exercise: write code, get instant validation. Checks test behavior on
// several cases; feedback names the failed requirement and why.
import { place, shake } from '@/kit/motion';
import { runPython, warmPython } from '@/py/runner';
import { confirmDialog } from '../dialog';
import { deleteCode, loadCode, mistakes, noteAnswer, saveCode } from '../store';
import type { ExerciseStep } from '../types';
import { button, codeBlock, h, icon, md, mdInline, panel } from '../ui';
import type { StepContext, StepView } from './context';
import { createBoard } from './board';
import { createWorkbench } from './workbench';

const FADE_LABEL: Record<ExerciseStep['fade'], string> = {
  completion: 'Complete the code',
  debug: 'Find and fix the bug',
  independent: 'Write it yourself',
  milestone: 'Project step',
  challenge: 'Challenge',
};

/** A challenge shows only how many checks pass, until this many failed runs. */
const CHALLENGE_REVEAL = 3;

/**
 * `keep`: the learner's code stays when they leave the step and come back
 * (in a lesson). A practice starts fresh each time: there the point is to
 * write it again.
 */
export function renderExercise(step: ExerciseStep, ctx: StepContext, options: { keep?: boolean } = {}): StepView {
  void warmPython().catch(() => undefined);
  let attempts = 0;
  let hintsShown = 0;
  let solved = false;
  // The solution was shown before the code passed.
  let helped = false;
  let disposed = false;

  // A challenge: a spec only. The checks and hints stay hidden until the
  // learner is stuck (CHALLENGE_REVEAL failed runs); a run only says how
  // many checks pass, so the learner must think of the edge cases.
  const challenge = step.fade === 'challenge';
  let revealed = !challenge;
  const cases = (step.cases ?? [{}]).map((c) => ({ ...c, setup: c.setup ?? step.given, files: c.files ?? step.files, web: c.web ?? step.web }));
  const checkRows = step.checks.map((check) =>
    h('li', { class: 'check' }, h('span', { class: 'check-mark' }), h('span', null, mdInline(check.pass))),
  );
  const feedback = h('div', { class: 'exercise-feedback', 'aria-live': 'polite' });
  const hintList = h('ol', { class: 'hints' });
  const hintButton = button(`Show a hint (1 of ${step.hints.length})`, { kind: 'ghost', small: true, icon: 'bulb', onClick: showHint });
  hintButton.hidden = !revealed;
  const checksList = h('ul', { class: 'checks' }, ...checkRows);
  checksList.hidden = !revealed;
  const checksTitle = h('h2', { class: 'todo-title' }, revealed ? 'Your code is correct when' : `${step.checks.length} hidden checks`);
  const checkSummary = h(
    'p',
    { class: 'challenge-note', hidden: revealed },
    'The checks are hidden: a run tells you how many pass. Test your code with your own values first, also the borders and the odd cases.',
  );
  const solutionButton = button('Show a solution', { kind: 'ghost', small: true, onClick: showSolution });
  solutionButton.hidden = true;
  const solutionSlot = h('div', { class: 'solution-slot' });
  // A project step starts with the learner's own code: the last version of
  // this step, or the code that passed the step before.
  const lessonId = ctx.lesson.id;
  // Other exercises keep a draft: "draft:<step>", one more for each file, and
  // a mark when it passed. A hard exercise that passed starts fresh: from
  // "My mistakes" it must be written again, not only run again.
  const keep = Boolean(options.keep) && !step.carry;
  const draftKey = (name?: string): string => `draft:${step.id}${name ? `@${name}` : ''}`;
  const passedKey = `draft:${step.id}:passed`;
  const startCode = step.starter.trimEnd();
  const hard = mistakes().some((m) => m.lessonId === lessonId && m.ref === `step:${step.id}`);
  const again = keep && hard && loadCode(lessonId, passedKey) !== undefined;
  const draft = (name?: string): string | undefined => (keep && !again ? loadCode(lessonId, draftKey(name)) : undefined);
  const own = step.carry
    ? (loadCode(lessonId, step.id) ?? (step.prev ? loadCode(lessonId, `${step.prev}:ok`) : undefined))
    : draft();
  // The other files of a project (models.py ...), each in its own tab.
  const moduleNames = Object.keys(step.modules ?? {});
  const ownSources = moduleNames.map((name) => {
    const mine = step.carry
      ? (loadCode(lessonId, `${step.id}@${name}`) ?? (step.prev ? loadCode(lessonId, `${step.prev}:ok@${name}`) : undefined))
      : draft(name);
    return { name, code: mine ?? step.modules?.[name].starter ?? '' };
  });
  const baseButton = button('Load a working version of the last step', {
    kind: 'ghost',
    small: true,
    onClick: async () => {
      if (!step.base) return;
      const ok = await confirmDialog({
        title: 'Load a working version?',
        body: `Your code${moduleNames.length ? ' in all files' : ''} is replaced by a version that passes the last step. Then you go on from there.`,
        confirm: 'Replace my code',
        danger: true,
      });
      if (ok) {
        bench.setCode(step.base);
        bench.setSources(step.baseModules ?? {});
      }
    },
  });
  baseButton.hidden = !step.base;
  // A command-line program: case 1 runs with the words the learner types.
  const argv = cases.some((c) => c.argv) ? (cases[0].argv ?? []) : undefined;
  const bench = createWorkbench({ code: own ?? step.starter, onRun, onEdit: () => edited(), tall: step.carry, files: step.files, sources: ownSources, argv });

  // Saved a moment after the last key, and at once when the step or the app is left.
  let saveTimer = 0;
  function edited(): void {
    if (!keep && !step.carry) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveNow, 400);
    restartButton.hidden = !keep;
  }
  function saveNow(): void {
    if (!saveTimer) return;
    window.clearTimeout(saveTimer);
    saveTimer = 0;
    const code = bench.getCode();
    const sources = bench.getSources();
    const same = code.trimEnd() === startCode && moduleNames.every((name) => (sources[name] ?? '').trimEnd() === (step.modules?.[name].starter ?? '').trimEnd());
    if (keep && same) return dropDraft();
    saveCode(lessonId, step.carry ? step.id : draftKey(), code);
    for (const [name, text] of Object.entries(sources)) saveCode(lessonId, step.carry ? `${step.id}@${name}` : draftKey(name), text);
  }
  function dropDraft(): void {
    window.clearTimeout(saveTimer);
    saveTimer = 0;
    for (const key of [draftKey(), passedKey, ...moduleNames.map((name) => draftKey(name))]) if (loadCode(lessonId, key) !== undefined) deleteCode(lessonId, key);
    restartButton.hidden = true;
  }
  window.addEventListener('pagehide', saveNow);
  const restartButton = button('Start again', {
    kind: 'ghost',
    small: true,
    icon: 'loop',
    onClick: async () => {
      const ok = await confirmDialog({
        title: 'Start this exercise again?',
        body: `Your code${moduleNames.length ? ' in all files' : ''} is replaced by the code that the exercise starts with.`,
        confirm: 'Start again',
        danger: true,
      });
      if (!ok || disposed) return;
      bench.setCode(startCode);
      bench.setSources(Object.fromEntries(moduleNames.map((name) => [name, step.modules?.[name].starter ?? ''])));
      dropDraft();
    },
  });
  restartButton.hidden = own === undefined || !keep;
  if (again) dropDraft();
  // A Raspberry Pi program: the board plays the run. An input on it runs the
  // code again from that moment (it is not one more attempt).
  const board = step.board
    ? createBoard({ onInput: (_, at) => void onRun(bench.getCode(), at), onOutput: (text) => bench.setOutput(text) })
    : null;

  const el = h(
    'div',
    { class: 'split split-wide' },
    h(
      'div',
      { class: 'split-text', 'data-enter': true },
      h('span', { class: `tag tag-${step.fade}` }, FADE_LABEL[step.fade]),
      md(step.prompt),
      step.given
        ? h('div', { class: 'given' }, h('div', { class: 'given-label' }, 'This code runs before your code:'), codeBlock(step.given).el)
        : null,
      checksTitle,
      checkSummary,
      checksList,
      feedback,
      hintList,
      h('div', { class: 'exercise-help' }, hintButton, solutionButton, baseButton, restartButton),
      solutionSlot,
    ),
    h('div', { class: 'split-visual', 'data-enter': true }, board?.el ?? null, bench.el),
  );

  function showHint(): void {
    if (hintsShown >= step.hints.length) return;
    const item = h('li', null, mdInline(step.hints[hintsShown]));
    hintList.append(item);
    place(item);
    hintsShown += 1;
    if (hintsShown >= step.hints.length) hintButton.hidden = true;
    else hintButton.querySelector('.btn-label')!.textContent = `Show a hint (${hintsShown + 1} of ${step.hints.length})`;
  }

  function showSolution(): void {
    if (!solved) helped = true;
    solutionButton.hidden = true;
    // A project of several files: each file of the solution with its name.
    const parts = moduleNames.length
      ? [['main.py', step.solution], ...moduleNames.map((name) => [name, step.modules?.[name].solution ?? ''])]
      : [['', step.solution]];
    solutionSlot.replaceChildren(
      h('div', { class: 'given-label' }, solved ? 'One possible solution:' : 'One possible solution. Type it yourself, then run it:'),
      ...parts.flatMap(([name, code]) => (name ? [h('div', { class: 'solution-file' }, icon('file', 15), name), codeBlock(code).el] : [codeBlock(code).el])),
    );
    place(solutionSlot);
  }

  /** Show the checks and the hints: the learner is stuck on a challenge. */
  function reveal(): void {
    if (revealed) return;
    revealed = true;
    checksTitle.textContent = 'Your code is correct when';
    checkSummary.hidden = true;
    checksList.hidden = false;
    hintButton.hidden = hintsShown >= step.hints.length;
    place(checksList);
  }

  function setChecks(states: (boolean | null)[]): void {
    checkRows.forEach((row, i) => {
      const state = states[i];
      row.classList.toggle('is-pass', state === true);
      row.classList.toggle('is-fail', state === false);
      const mark = row.querySelector('.check-mark')!;
      mark.replaceChildren(state === null ? '' : icon(state ? 'check' : 'cross', 14));
    });
  }

  async function onRun(code: string, from?: number): Promise<void> {
    if (board && from === undefined) board.reset();
    const sources = bench.getSources();
    if (step.carry) {
      saveCode(lessonId, step.id, code);
      for (const [name, text] of Object.entries(sources)) saveCode(lessonId, `${step.id}@${name}`, text);
    }
    // Case 1 is the code as written: it gets the answers the learner types.
    const done = await bench.interact((stdin, seed) =>
      runPython({
        code,
        cases: cases.map((c, i) =>
          i === 0
            ? { ...c, stdin, seed, argv: bench.getArgv() ?? c.argv, gpio: board ? { ...c.gpio, events: [...(c.gpio?.events ?? []), ...board.inputs()] } : c.gpio }
            : c,
        ),
        pytest: step.pytest,
        checks: step.checks.map((c) => ({ expr: c.expr, misconceptions: c.misconceptions })),
        sources,
      }),
    );
    if (!done || disposed) return;
    const { result } = done;
    if (from === undefined) attempts += 1;
    if (board) board.play(result.gpio, result.stdout, from);
    else bench.setOutput(result.stdout);
    bench.setFiles(result.files);
    bench.setExitCode(result.exitCode);
    bench.setWindow(result.gui);
    bench.setCharts(result.plot);
    bench.setServer(result.server);
    bench.showError(result.error);
    bench.markError(result.error);
    // When Python stopped with an error, the checks that did not pass were
    // not really reached: they stay neutral, and the error card explains.
    setChecks(result.checks.map((c) => (c.pass ? true : result.error ? null : false)));

    const failedIndex = result.checks.findIndex((c) => !c.pass);
    if (failedIndex === -1) {
      if (step.carry) {
        saveCode(lessonId, `${step.id}:ok`, code);
        for (const [name, text] of Object.entries(sources)) saveCode(lessonId, `${step.id}:ok@${name}`, text);
      }
      if (!solved) {
        solved = true;
        ctx.grade(attempts === 1);
        // Hard work goes on the "My mistakes" list; an easy pass takes it off.
        noteAnswer(lessonId, `${step.isExtra ? 'extra' : 'step'}:${step.id}`, helped || attempts > 2);
        ctx.done();
      }
      if (keep) {
        saveNow();
        if (loadCode(lessonId, draftKey()) !== undefined) saveCode(lessonId, passedKey, '1');
      }
      feedback.replaceChildren(
        panel('good', 'All checks pass.', step.after ? md(step.after, 'prose prose-small') : null),
      );
      hintButton.hidden = true;
      solutionButton.hidden = false;
      solutionButton.querySelector('.btn-label')!.textContent = 'Compare with a model solution';
      place(feedback.children);
      return;
    }

    const failed = result.checks[failedIndex];
    const check = step.checks[failedIndex];
    shake(bench.frame);
    if (!revealed && attempts >= CHALLENGE_REVEAL) reveal();
    if (!revealed) {
      const passing = result.checks.filter((c) => c.pass).length;
      feedback.replaceChildren(
        panel(
          'bad',
          result.error ? 'Python stopped with an error.' : `${passing} of ${result.checks.length} checks pass.`,
          h(
            'p',
            null,
            result.error
              ? 'Read the message under the editor, fix that line, and run again.'
              : `Not yet. Which input could break your code? After ${CHALLENGE_REVEAL - attempts} more ${CHALLENGE_REVEAL - attempts === 1 ? 'run' : 'runs'}, the checks and hints open.`,
          ),
        ),
      );
      place(feedback.children);
      return;
    }
    if (result.error) {
      // A targeted note for this kind of error, if the lesson has one.
      // Otherwise the general advice: read the message.
      feedback.replaceChildren(
        panel(
          'bad',
          'Python stopped with an error.',
          h('p', null, failed.note ? mdInline(failed.note) : 'Read the message under the editor. Fix that line, then run again.'),
        ),
      );
    } else {
      feedback.replaceChildren(
        panel(
          'bad',
          failed.case ? 'It works for your values, but not in general.' : 'Not yet.',
          failed.case ? h('p', null, mdInline(`The check failed when ${failed.case}.`)) : null,
          h('p', null, mdInline(failed.note ?? check.hint)),
        ),
      );
    }
    place(feedback.children);
    if (attempts >= (challenge ? 2 * CHALLENGE_REVEAL : 3) && !solved) solutionButton.hidden = false;
  }

  ctx.dock.primary('Continue', false);
  ctx.dock.note('Run your code to check it. Ctrl + Enter also runs.');
  return {
    el,
    dispose() {
      saveNow();
      window.removeEventListener('pagehide', saveNow);
      disposed = true;
      bench.dispose();
      board?.dispose();
    },
  };
}
