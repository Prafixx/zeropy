// Pixelify Sans (titles, buttons, numbers), Silkscreen (tiny labels, and the
// Z of the titles), Figtree (text), JetBrains Mono (code).
import '@fontsource-variable/pixelify-sans';
import '@fontsource/silkscreen/400.css';
import '@fontsource-variable/figtree';
import '@fontsource-variable/figtree/wght-italic.css';
import '@fontsource-variable/jetbrains-mono';
import './styles/tokens.css';
import './styles/app.css';
import './kit/settings'; // applies the saved theme and motion before the first paint
import { mountSky } from './kit/sky';
import { mountHorizon, setHorizon, type HorizonPlace } from './kit/horizon';
import { mountHome } from './engine/home';
import { mountLesson } from './engine/player';
import { mountReview } from './engine/review-page';
import { mountPlayground } from './engine/playground';
import { mountCheatSheet } from './engine/cheatsheet';
import { mountMistakes } from './engine/mistakes-page';
import { mountNext } from './engine/next-page';
import { mountPractice } from './engine/practice-page';
import { mountKnowledge } from './engine/knowledge-page';
import { mountTitleBar, updateTitleBar } from './engine/titlebar';
import { createShell, type Place, type Shell } from './engine/shell';

// The pixel of the boxes (--px-base in tokens.css), in whole screen
// pixels: at a zoom of 1.42, 3 CSS pixels would be 4.26 screen pixels and
// the edges would blur. A zoom or a move to another screen changes it.
function pixelSize(): void {
  const style = document.documentElement.style;
  const base = Number(getComputedStyle(document.documentElement).getPropertyValue('--px-base')) || 3;
  const ratio = window.devicePixelRatio || 1;
  const whole = (n: number): string => `${Math.max(1, Math.round(n * ratio)) / ratio}px`;
  style.setProperty('--px', whole(base));
  style.setProperty('--px-s', whole(Math.max(1, base - 1)));
}
pixelSize();
window.addEventListener('resize', pixelSize);

const root = document.getElementById('app')!;
let unmount: (() => void) | null = null;
let shell: Shell | null = null;

function route(): void {
  const parts = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  // The player updates the step number with replaceState, which fires no
  // hashchange. So every event here is a real navigation.
  unmount?.();
  updateTitleBar();
  // A lesson or a practice session: the sky dims a little (--lesson-dim).
  document.documentElement.classList.toggle('in-lesson', parts[0] === 'lesson' || ((parts[0] === 'practice' || parts[0] === 'review') && parts.length > 1));
  // A lesson opens in focus mode: full screen, without the sidebar.
  if (parts[0] === 'lesson' && parts[1]) {
    shell?.remove();
    shell = null;
    unmount = mountLesson(root, parts[1], parts[2] ? Number(parts[2]) : undefined);
    setHorizon('lesson');
    return;
  }
  shell ??= createShell(root);
  const page = shell.page;
  // Each tab is its own place in the land at the foot of the page.
  const LAND: Record<Place, HorizonPlace> = {
    course: 'course',
    review: 'review',
    practice: 'practice',
    mistakes: 'mistakes',
    knowledge: 'knowledge',
    playground: 'playground',
    cheatsheet: 'cheatsheet',
    next: 'next',
  };
  const at = (place: Place): void => {
    shell!.show(place);
    // The landing (a first visit) has its own scene, the lake.
    setHorizon(document.querySelector('.home.has-scene') ? null : LAND[place]);
  };
  if (parts[0] === 'review') {
    unmount = mountReview(page);
    at('review');
  } else if (parts[0] === 'playground') {
    unmount = mountPlayground(page);
    at('playground');
  } else if (parts[0] === 'next') {
    unmount = mountNext(page);
    at('next');
  } else if (parts[0] === 'mistakes') {
    unmount = mountMistakes(page);
    at('mistakes');
  } else if (parts[0] === 'practice') {
    unmount = mountPractice(page, parts[1], parts.slice(2));
    at('practice');
  } else if (parts[0] === 'knowledge') {
    unmount = mountKnowledge(page);
    at('knowledge');
  } else if (parts[0] === 'cheatsheet') {
    unmount = mountCheatSheet(page);
    at('cheatsheet');
  } else {
    unmount = mountHome(page, parts[0] === 'course' ? 'course' : 'start');
    at('course');
  }
}

mountSky();
mountHorizon();
mountTitleBar();
window.addEventListener('hashchange', route);
route();

// In a browser, ask to keep the progress: without this, Safari may delete
// the data of a site that was not opened for some days.
if (window.location.protocol !== 'app:') void navigator.storage?.persist?.().catch(() => false);
