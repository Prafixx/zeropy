// Spaced review outside a lesson: all due cards, mixed across lessons.
import { place } from '@/kit/motion';
import { describeWait, dueCards, knownCards, nextDue, seenCardCount } from './store';
import { button, emptyState, h, icon, shuffle } from './ui';
import type { StepContext } from './steps/context';
import { renderCards } from './steps/simple';
import { LEVEL_NAME } from './knowledge';
import { weakTopics } from './weak-spots';

/** The weakest topics, with a button that practices them (or nothing). */
function weakCard(): HTMLElement | null {
  const topics = weakTopics(3);
  if (!topics.length) return null;
  return h(
    'section',
    { class: 'px-box weak-card', 'aria-labelledby': 'weak-title' },
    h('span', { class: 'kicker' }, 'From your answers'),
    h('h2', { class: 'pane-title', id: 'weak-title' }, 'Your weak spots'),
    h('p', { class: 'pane-text' }, 'The topics you know least right now. A short set of their exercises and questions moves them up.'),
    h(
      'ol',
      { class: 'pane-rows' },
      ...topics.map((t) =>
        h(
          'li',
          { class: 'pane-row' },
          h('span', { class: 'pane-row-text' }, h('strong', null, t.text), h('small', null, `From ${t.lesson.title}`)),
          h('span', { class: `know-badge is-${t.level}` }, LEVEL_NAME[t.level]),
        ),
      ),
    ),
    h('a', { class: 'btn btn-primary', href: '#/practice/weak' }, h('span', { class: 'btn-label' }, 'Practice my weak spots'), icon('target', 20)),
  );
}

export function mountReview(root: HTMLElement): () => void {
  let dispose: (() => void) | undefined;
  let primaryAction: () => void = () => undefined;
  const body = h('div', { class: 'step-body' });
  const note = h('div', { class: 'dock-note' });
  const primary = button('Continue', { kind: 'primary', icon: 'right', onClick: () => primaryAction() });

  root.replaceChildren(
    h(
      'div',
      { class: 'player' },
      h('main', { class: 'player-main is-page', tabindex: '0' }, h('h1', { class: 'sr-only' }, 'Review'), body),
      h('footer', { class: 'dock' }, note, primary),
    ),
  );

  function finish(): void {
    dispose?.();
    const due = nextDue();
    body.replaceChildren(
      h(
        'div',
        { class: 'single' },
        h('h1', { class: 'display' }, 'Review'),
        emptyState(
          'check',
          'Review done',
          due ? `Your next review is ${describeWait(due)}. Short tests after a pause make memory last.` : 'Come back after your next lesson.',
        ),
        weakCard(),
      ),
    );
    place(body.children);
    primary.hidden = true;
  }

  function start(practiceAll: boolean): void {
    const cards = practiceAll ? shuffle(knownCards()).slice(0, 6) : shuffle(dueCards()).slice(0, 12);
    primary.hidden = false;
    const ctx: StepContext = {
      lesson: undefined as never,
      dock: {
        primary(label, enabled, onClick) {
          primary.querySelector('.btn-label')!.textContent = label === 'Continue' ? 'Finish' : label;
          primary.disabled = !enabled;
          primaryAction = onClick ?? finish;
        },
        note: (text) => (note.textContent = text),
      },
      done: () => ctx.dock.primary('Finish', true),
      objective: () => undefined,
      grade: () => undefined,
    };
    const view = renderCards(ctx, cards, 'Answer from memory. Cards from different lessons are mixed on purpose.');
    dispose = view.dispose;
    body.replaceChildren(view.el);
    place(view.el);
    view.entered?.();
  }

  if (dueCards().length > 0) start(false);
  else {
    primary.hidden = true;
    const due = nextDue();
    body.replaceChildren(
      h(
        'div',
        { class: 'single' },
        h('h1', { class: 'display' }, 'Review'),
        emptyState(
          'loop',
          'Nothing is due now',
          seenCardCount() === 0 ? 'Finish a lesson first. Its questions will come back here, just before you would forget them.' : due ? `Your next review is ${describeWait(due)}.` : 'Come back after your next lesson.',
          knownCards().length > 0 ? button('Practice anyway', { kind: 'plain', onClick: () => start(true) }) : null,
        ),
        weakCard(),
      ),
    );
    place(body.children);
  }

  return () => dispose?.();
}
