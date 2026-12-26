import { useLingui } from '@lingui/react';
import type { CefrLevel, ExamSkill } from '@ponte/core';
import { useCourse } from '../course/content.ts';

export function useExamLabels() {
  const { i18n } = useLingui();
  const { course } = useCourse();
  const parts: Record<ExamSkill, string> = {
    listening: i18n._('exam.part.listening'),
    reading: i18n._('exam.part.reading'),
    vocabularyGrammar: i18n._('exam.part.vocabularyGrammar'),
    writing: i18n._('exam.part.writing'),
    speaking: i18n._('exam.part.speaking'),
  };
  return {
    title: (level: CefrLevel) => i18n._('path.exam', { level }),
    /** «Primeiros passos», na língua de origem. */
    levelTitle: (level: CefrLevel) =>
      course.levels.find((entry) => entry.level === level)?.title ?? '',
    parts,
  };
}
