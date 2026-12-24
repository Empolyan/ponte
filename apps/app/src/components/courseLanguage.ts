import type { LanguageConfig } from '@ponte/core';
import { createContext, use } from 'react';

export interface CourseLanguage {
  /** Configuração da língua que se aprende. */
  target: Pick<LanguageConfig, 'code' | 'direction' | 'specialCharacters'>;
  /** Código da língua das explicações. */
  source: string;
}

/** Envolve os ecrãs de um curso: `<CourseLanguageContext value={{ target, source }}>`. */
export const CourseLanguageContext = createContext<CourseLanguage | null>(null);

export function useCourseLanguage(): CourseLanguage {
  const language = use(CourseLanguageContext);
  if (!language) throw new Error('Missing CourseLanguageContext');
  return language;
}
