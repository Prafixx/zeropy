// The topics (objectives) the learner knows least, from their answers
// (knowledge.ts). Used by My knowledge, the Review tab and the "weak spots"
// practice set.
import { effective, levelOf } from './knowledge';
import type { Level } from './knowledge';
import { course, getLesson } from './registry';
import { isSkipped, knowledgeOf } from './store';
import type { Lesson } from './types';

export interface Topic {
  lesson: Lesson;
  id: string;
  text: string;
  level: Level;
  p: number;
}

export function topicsOf(lesson: Lesson): Topic[] {
  return lesson.objectives.map((o) => {
    const state = knowledgeOf(lesson.id, o.id);
    return { lesson, id: o.id, text: o.text, level: levelOf(state), p: state ? effective(state) : 0 };
  });
}

/** Every lesson of the course and of its paths. */
export function allLessons(): Lesson[] {
  const entries = [...course.modules.flatMap((m) => m.lessons), ...(course.paths ?? []).flatMap((p) => p.modules.flatMap((m) => m.lessons))];
  return entries.map((e) => getLesson(e.id)).filter((l): l is Lesson => Boolean(l));
}

/** The practiced topics that are "Not yet" or "Learning", the weakest first. */
export function weakTopics(limit = 3): Topic[] {
  return allLessons()
    .filter((l) => !isSkipped(l.id))
    .flatMap(topicsOf)
    .filter((t) => t.level === 'weak' || t.level === 'learning')
    .sort((a, b) => a.p - b.p)
    .slice(0, limit);
}
