import { planExam, type LevelExam } from '@ponte/core';
import { useMemo } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import type { OpenUnit } from '../course/content.ts';
import { SessionScreen } from '../lesson/LessonScreen.tsx';
import type { SessionSource } from '../lesson/sessionSource.ts';

interface ExamScreenProps {
  exam: LevelExam;
  /** Todas as unidades do nível: é nelas que se ensina o que o exame treina. */
  units: readonly OpenUnit[];
}

/** O exame de um nível. Faz-se no ecrã da lição, como um teste. */
export function ExamScreen({ exam, units }: ExamScreenProps) {
  const language = useCourseLanguage();
  const source = useMemo((): SessionSource => {
    const plan = planExam(
      exam,
      units.map(({ unit }) => unit),
      language,
    );
    return {
      id: exam.id,
      unit: null,
      exam: { level: exam.level, minutes: exam.minutes, units },
      restore: () => plan,
      prepare: () => plan,
    };
  }, [exam, units, language]);
  return <SessionScreen source={source} />;
}
