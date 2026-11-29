// The slow life behind the pages (stars, clouds, waves, boats, birds). The
// browser would draw it as often as the screen can: 240 times a second on a
// fast screen, for things that move a few pixels a second. That kept most of
// a processor core busy while nothing happened. So these animations are
// paused and moved on by one clock: 30 times a second, each star less often,
// slower when ZeroPy is not the active window, and not at all when hidden.
// Fast, short animations (buttons, menus, steps of a lesson) are not touched.
const SCENERY = '.sky, .horizon, .scene, .landing';
const TICK = 1000 / 30;
/** A star changes slowly: it moves on at every fourth tick, in turn. */
const STAR_TURN = 4;
/** Not the active window: every third tick. */
const AWAY_TURN = 3;
/** A longer gap (a sleeping computer) does not jump. */
const MAX_STEP = 200;

interface Moved {
  animation: Animation;
  target: Element | null;
  star: boolean;
  /** Its time. Kept here: asking an animation for its time or its state makes
   * the browser work out the styles again, hundreds of times a second. */
  time: number;
  end: number;
  /** Time that this star has not used yet. */
  owed: number;
}

const moved = new Map<Animation, Moved>();
let timer = 0;
let last = 0;
let tick = 0;

let waiting: Animation[] = [];

/** Takes over the clock of one slow animation. */
export function ambient(animation: Animation): void {
  // All that start together are read together, then changed together.
  if (waiting.length === 0) queueMicrotask(adopt);
  waiting.push(animation);
}

function adopt(): void {
  const found: Moved[] = [];
  for (const animation of waiting) {
    const effect = animation.effect as KeyframeEffect | null;
    if (!effect || moved.has(animation) || animation.playState === 'idle') continue;
    const timing = effect.getComputedTiming();
    if (timing.iterations !== Infinity && Number(timing.duration) < 3000) continue;
    const target = effect.target;
    found.push({ animation, target, star: target?.classList.contains('star') ?? false, time: Number(animation.currentTime ?? 0), end: Number(timing.endTime), owed: 0 });
  }
  waiting = [];
  for (const m of found) {
    m.animation.pause();
    moved.set(m.animation, m);
  }
  if (found.length) start();
}

function step(): void {
  const now = performance.now();
  const dt = Math.min(now - last, MAX_STEP);
  tick += 1;
  if (!document.hasFocus() && tick % AWAY_TURN !== 0) return;
  last = now;
  let i = 0;
  for (const m of moved.values()) {
    const { animation } = m;
    if (!m.target?.isConnected) {
      moved.delete(animation);
      continue;
    }
    if (m.star) {
      m.owed += dt;
      i += 1;
      if ((i + tick) % STAR_TURN !== 0) continue;
    }
    m.time += m.star ? m.owed : dt;
    m.owed = 0;
    if (m.time >= m.end) {
      // A boat or a bird has crossed the page.
      animation.finish();
      moved.delete(animation);
    } else animation.currentTime = m.time;
  }
  if (moved.size === 0) stop();
}

function start(): void {
  if (timer || document.hidden) return;
  last = performance.now();
  timer = window.setInterval(step, TICK);
}

function stop(): void {
  window.clearInterval(timer);
  timer = 0;
}

/** Watches for the animations of the scenery (once, at the start). */
export function mountAmbient(): void {
  document.addEventListener(
    'animationstart',
    (event) => {
      const target = event.target as Element;
      if (target.closest?.(SCENERY)) target.getAnimations({ subtree: false }).forEach(ambient);
    },
    true,
  );
  // Reduced motion, or a part of the land that is hidden: not ours any more.
  document.addEventListener(
    'animationcancel',
    (event) => {
      for (const m of moved.values()) if (m.target === event.target) moved.delete(m.animation);
    },
    true,
  );
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : moved.size && start()));
  document.querySelectorAll(SCENERY).forEach((el) => el.getAnimations({ subtree: true }).forEach(ambient));
}
