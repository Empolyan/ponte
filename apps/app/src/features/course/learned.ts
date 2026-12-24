import { planSession, unitSequence, type CourseLanguages, type Progress } from '@ponte/core';
import type { OpenUnit } from './content.ts';

/** Ids das palavras e notas que já apareceram nas lições feitas ou começadas. */
export function learnedIds(
  units: readonly OpenUnit[],
  progress: Progress,
  languages: CourseLanguages,
): ReadonlySet<string> {
  // O que já se treinou conta sempre, mesmo que a lição tenha mudado entretanto.
  const ids = new Set(Object.keys(progress.answers));
  for (const { unit } of units) {
    for (const lessonId of unitSequence(unit)) {
      const lesson = progress.lessons[lessonId];
      if (!lesson) continue;
      const steps = planSession(unit, lessonId, languages)?.steps ?? [];
      for (const step of lesson.runs > 0 ? steps : steps.slice(0, lesson.recorded.entries)) {
        if (step.type === 'vocab') for (const id of step.items) ids.add(id);
        if (step.type === 'grammar') ids.add(step.note);
      }
    }
  }
  return ids;
}
