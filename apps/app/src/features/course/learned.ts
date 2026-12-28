import {
  planSession,
  unitSequence,
  wordsWithForms,
  type CourseLanguages,
  type Progress,
  type VocabItem,
} from '@ponte/core';
import { useMemo } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { useOpenUnits, useProgress } from '../progress/progress.ts';
import type { OpenUnit } from './content.ts';

/**
 * As palavras das unidades abertas, só com as formas que a pessoa já encontrou. `learned` é o que
 * `learnedIds` devolve.
 */
export const knownWords = (
  units: readonly OpenUnit[],
  learned: ReadonlySet<string>,
): ReadonlyMap<string, VocabItem> =>
  wordsWithForms(
    units.map(({ unit }) => unit),
    (id) => learned.has(id),
  );

export function useKnownWords(): ReadonlyMap<string, VocabItem> {
  const language = useCourseLanguage();
  const open = useOpenUnits();
  const progress = useProgress();
  return useMemo(
    () => knownWords(open, learnedIds(open, progress, language)),
    [open, progress, language],
  );
}

/** Ids das palavras, formas novas e notas que já apareceram nas lições feitas ou começadas. */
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
        if (step.type === 'vocab' || step.type === 'forms')
          for (const id of step.items) ids.add(id);
        if (step.type === 'grammar') ids.add(step.note);
      }
    }
  }
  return ids;
}
