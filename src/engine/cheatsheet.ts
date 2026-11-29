// Cheat sheet: every key card of the theory steps, by module, with a search.
// Built from the lesson files, so it grows with the course. The index lists
// the modules; the part of a module shows its lessons, each with its key
// facts as small cards (the code first, what it means under it). A search
// shows the matches of every module at once, and the index marks the
// modules that have some.
import { place } from '@/kit/motion';
import { course, getLesson, lessonLabel } from './registry';
import { lessonState } from './store';
import { twoPane, type PaneItem } from './two-pane';
import { h, icon, mdInline } from './ui';
import type { Lesson } from './types';

interface Entry {
  /** Lower-case text for the search. */
  find: string;
  el: HTMLElement;
}

interface LessonFacts {
  lesson: Lesson;
  entries: Entry[];
}

interface Group {
  id: string;
  title: string;
  kicker: string;
  /** The heading in the index: the Python course, or a path. */
  heading: string;
  lessons: LessonFacts[];
}

export function mountCheatSheet(root: HTMLElement): () => void {
  const groups: Group[] = [];

  // The Python modules, then the modules of each path (Linux, Pi ...).
  const parts = [
    ...course.modules.map((mod, m) => ({ id: `m${m + 1}`, mod, title: mod.title, kicker: `Module ${m + 1}`, heading: 'Python' })),
    ...(course.paths ?? []).flatMap((path) =>
      path.modules.map((mod, m) => ({ id: `${path.id}-${m + 1}`, mod, title: mod.title, kicker: path.short, heading: path.title })),
    ),
  ];
  parts.forEach(({ id, mod, title, kicker, heading }) => {
    const lessons: LessonFacts[] = [];
    for (const ref of mod.lessons) {
      const lesson = getLesson(ref.id);
      if (!lesson) continue;
      const entries: Entry[] = [];
      lesson.steps.forEach((step) => {
        if (step.type !== 'theory') return;
        for (const key of step.keys ?? []) {
          const el = h('li', { class: 'sheet-fact px-box' }, h('code', { class: 'keycard-code' }, key.code), h('span', { class: 'sheet-means' }, mdInline(key.means)));
          entries.push({ find: `${key.code} ${key.means} ${lesson.title}`.toLowerCase(), el });
        }
      });
      if (entries.length) lessons.push({ lesson, entries });
    }
    if (lessons.length) groups.push({ id, title, kicker, heading, lessons });
  });

  const count = (g: Group, only = false): number => g.lessons.reduce((n, l) => n + (only ? l.entries.filter(matches) : l.entries).length, 0);
  const total = groups.reduce((n, g) => n + count(g), 0);
  let words: string[] = [];
  const matches = (entry: Entry): boolean => words.every((w) => entry.find.includes(w));
  const empty = (): HTMLElement => h('p', { class: 'sheet-empty' }, 'Nothing matches. Try a shorter word, for example "list" or "len".');

  /** One lesson: its name and a way in, then its facts (only the matches while searching). */
  function lessonBlock(item: LessonFacts, kicker?: string): HTMLElement | null {
    const shown = item.entries.filter(matches);
    if (!shown.length) return null;
    const done = lessonState(item.lesson.id).done;
    return h(
      'section',
      { class: 'sheet-lesson' },
      h(
        'header',
        { class: 'sheet-lesson-head' },
        h('h3', { class: 'pane-subtitle' }, kicker ? h('span', { class: 'sheet-lesson-kicker' }, kicker) : null, item.lesson.title),
        h('a', { class: `sheet-open${done ? ' is-done' : ''}`, href: `#/lesson/${item.lesson.id}`, title: lessonLabel(item.lesson) }, done ? icon('check', 14) : null, done ? 'Open again' : 'Open the lesson', icon('right', 14)),
      ),
      h('ol', { class: 'sheet-facts' }, ...shown.map((e) => e.el)),
    );
  }

  /** The facts of one module (only the matches while searching). */
  function part(group: Group): HTMLElement {
    const blocks = group.lessons.map((l) => lessonBlock(l)).filter((b): b is HTMLElement => b !== null);
    const facts = count(group);
    return h(
      'div',
      { class: 'pane-part sheet-part' },
      h('span', { class: 'kicker' }, group.kicker),
      h('h2', { class: 'pane-title' }, group.title),
      h('p', { class: 'muted' }, words.length ? `${count(group, true)} of ${facts} facts match` : `${facts} key facts in ${group.lessons.length} lesson${group.lessons.length === 1 ? '' : 's'}`),
      ...(blocks.length ? blocks : [empty()]),
    );
  }

  // The matches of all modules: not in the index, shown while searching.
  const results: PaneItem = {
    id: 'results',
    label: 'Search results',
    hidden: true,
    render: () => {
      const blocks = groups.flatMap((g) => g.lessons.map((l) => lessonBlock(l, `${g.kicker} · `))).filter((b): b is HTMLElement => b !== null);
      const hits = groups.reduce((n, g) => n + count(g, true), 0);
      return h(
        'div',
        { class: 'pane-part sheet-part' },
        h('span', { class: 'kicker' }, 'All modules and paths'),
        h('h2', { class: 'pane-title' }, `${hits} of ${total} key facts match`),
        ...(blocks.length ? blocks : [empty()]),
      );
    },
  };
  const items: PaneItem[] = [
    results,
    ...groups.map((g, i) => ({
      id: g.id,
      group: g.heading !== groups[i - 1]?.heading ? g.heading : undefined,
      label: g.title,
      note: `${g.kicker} · ${count(g)} facts`,
      render: () => part(g),
    })),
  ];
  const pane = twoPane('Modules and paths of the cheat sheet', items, groups[0]?.id);

  const countEl = h('span', { class: 'sheet-count', 'aria-live': 'polite' }, `${total} key facts`);
  const search = h('input', {
    class: 'sheet-search',
    type: 'search',
    placeholder: 'Search, for example: append, range, KeyError',
    'aria-label': 'Search the cheat sheet',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  // Typing shows the matches of all modules; an empty search goes back to
  // the module that was open. A module chosen while searching shows its matches.
  let before = groups[0]?.id ?? 'results';
  search.addEventListener('input', () => {
    const was = words.length > 0;
    words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = groups.reduce((n, g) => n + count(g, true), 0);
    countEl.textContent = words.length ? `${shown} of ${total} match` : `${total} key facts`;
    pane.mark(words.length ? new Set(groups.filter((g) => count(g, true) > 0).map((g) => g.id)) : null);
    if (words.length && !was) {
      if (pane.current() !== 'results') before = pane.current();
      pane.select('results');
    } else if (!words.length) pane.select(before);
    else pane.select(pane.current());
  });

  const page = h(
    'div',
    { class: 'player' },
    h(
      'main',
      { class: 'player-main', tabindex: '0' },
      h(
        'div',
        { class: 'zp-page pane-page sheet' },
        h(
          'header',
          { class: 'zp-page-head', 'data-enter': true },
          h('h1', { class: 'display' }, 'Cheat sheet'),
          h('p', { class: 'lead' }, 'The key facts of every lesson, also of the paths. Search for a word, or pick a part.'),
          h('label', { class: 'sheet-search-row' }, icon('search', 20), search, countEl),
        ),
        h('div', { class: 'pane-wrap', 'data-enter': true }, pane.el),
      ),
    ),
  );
  root.replaceChildren(page);
  place(page.querySelectorAll('[data-enter]'));
  // Not on a phone: there it would open the keyboard over the page.
  if (window.matchMedia('(hover: hover)').matches) search.focus();
  return () => undefined;
}
