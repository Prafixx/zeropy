// The layout of the pages with many parts (Mixed practice, Knowledge, Cheat
// sheet, After the course, See the course): an index on the left and one
// part on the right, as two cards. The page scrolls as a whole, with no
// inner scroll box. The index stays in view while you scroll, but only when
// it fits in the window: a taller index scrolls with the page, so it is
// never cut. On a phone the index is a row of chips above the part.
import { h } from './ui';

export interface PaneItem {
  id: string;
  /** The name in the index. */
  label: string;
  /** A small line under the name: a count, a state. */
  note?: string;
  /** Something small on the right of the name: a meter, a badge. */
  extra?: HTMLElement | null;
  /** The heading of the group this item starts in the index. */
  group?: string;
  /** Draws the part, when it is chosen. */
  render: () => HTMLElement;
  /** Not in the index: chosen only by the page (the results of a search). */
  hidden?: boolean;
}

export interface TwoPane {
  el: HTMLElement;
  /** The chosen part. */
  current(): string;
  /** Chooses a part (and draws it). */
  select(id: string, focus?: boolean): void;
  /** Marks parts in the index (search: which parts have matches). */
  mark(ids: Set<string> | null): void;
}

export function twoPane(label: string, items: PaneItem[], initial?: string): TwoPane {
  const body = h('div', { class: 'pane-body', role: 'tabpanel', tabindex: '0' });
  const buttons = new Map<string, HTMLButtonElement>();
  const nav = h('div', { class: 'pane-nav', role: 'tablist', 'aria-label': label, 'aria-orientation': 'vertical' });
  let chosen = '';

  for (const item of items) {
    if (item.group) nav.append(h('span', { class: 'pane-group kicker' }, item.group));
    const button = h(
      'button',
      { type: 'button', class: 'pane-tab', role: 'tab', id: `pane-${item.id}`, 'aria-selected': 'false' },
      h('span', { class: 'pane-tab-text' }, h('strong', null, item.label), item.note ? h('small', null, item.note) : null),
      item.extra ?? null,
    );
    if (item.hidden) button.hidden = true;
    button.addEventListener('click', () => select(item.id, false));
    buttons.set(item.id, button);
    nav.append(button);
  }

  // The arrow keys move through the index, like real tabs.
  nav.addEventListener('keydown', (event) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const ids = items.filter((i) => !i.hidden).map((i) => i.id);
    let at = ids.indexOf(chosen);
    if (event.key === 'Home') at = 0;
    else if (event.key === 'End') at = ids.length - 1;
    else at = (at + (event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length;
    select(ids[at], true);
  });

  const pane = h('div', { class: 'pane' }, nav, body);
  /** The element that scrolls the page. */
  const scroller = (): HTMLElement | null => pane.closest<HTMLElement>('.player-main, .app-page');
  // The index stays in view only when it fits in the window.
  let shown = false;
  const stick = (): void => {
    // The page is gone: stop listening (each visit made one more listener).
    if (pane.isConnected) shown = true;
    else if (shown) {
      window.removeEventListener('resize', stick);
      watcher.disconnect();
      return;
    }
    const box = scroller();
    pane.classList.toggle('is-nav-sticky', Boolean(box) && nav.offsetHeight + 32 <= (box?.clientHeight ?? 0));
  };
  const watcher = new ResizeObserver(stick);
  watcher.observe(nav);
  window.addEventListener('resize', stick);

  function select(id: string, focus = false): void {
    const item = items.find((i) => i.id === id) ?? items[0];
    if (!item) return;
    chosen = item.id;
    for (const [key, button] of buttons) {
      const on = key === item.id;
      button.setAttribute('aria-selected', String(on));
      button.tabIndex = on ? 0 : -1;
      button.classList.toggle('is-current', on);
    }
    body.setAttribute('aria-labelledby', `pane-${item.id}`);
    body.replaceChildren(item.render());
    // The page was scrolled down past the top of the part: show its top.
    const box = scroller();
    if (box && body.getBoundingClientRect().top < box.getBoundingClientRect().top) {
      box.scrollTop -= box.getBoundingClientRect().top - body.getBoundingClientRect().top + 16;
    }
    const button = buttons.get(item.id);
    if (focus) button?.focus({ preventScroll: true });
    // On a phone the index is a row: bring the chosen chip into view.
    if (nav.scrollWidth > nav.clientWidth) button?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    requestAnimationFrame(stick);
  }

  function mark(ids: Set<string> | null): void {
    for (const [key, button] of buttons) {
      button.classList.toggle('is-dim', ids !== null && !ids.has(key));
      button.classList.toggle('is-hit', ids !== null && ids.has(key));
    }
  }

  select(initial ?? items[0]?.id ?? '');
  return { el: pane, current: () => chosen, select, mark };
}
