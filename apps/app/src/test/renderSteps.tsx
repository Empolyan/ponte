import { I18nProvider } from '@lingui/react';
import { gradeExercise, type SessionStep, type Unit } from '@ponte/core';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { CourseLanguageContext } from '../components/courseLanguage.ts';
import { ContentStep } from '../features/lesson/ContentStep.tsx';
import { ExerciseStep } from '../features/lesson/ExerciseStep.tsx';
import { StepContext, type StepControls } from '../features/lesson/step.ts';
import { PreferencesContext, readPreferences } from '../features/preferences/preferences.ts';
import { i18n } from '../i18n/index.ts';
import { createMemoryStorage } from '../storage/memoryStorage.ts';
import { respond } from './study.ts';
import { languages } from './unit.ts';

const nothing = () => undefined;
const controls: StepControls = {
  sessionId: 't-u01.l1',
  grade: null,
  isRepeat: false,
  answer: nothing,
  next: nothing,
  retry: nothing,
  skip: nothing,
  skipSound: nothing,
  isStrayTap: () => false,
};
const preferences = await readPreferences(createMemoryStorage());

/** Depois de uma resposta certa, que é quando aparece o botão de ouvir a frase. */
const answered = (step: SessionStep | null): StepControls =>
  step?.type === 'exercise'
    ? { ...controls, grade: gradeExercise(step.exercise, respond(step.exercise, true), languages) }
    : controls;

/** Mostra de uma vez todos os passos de uma sessão, por responder ou já respondidos. */
export const renderSteps = (
  steps: readonly (SessionStep | null)[],
  unit: Unit,
  /** Com as unidades já carregadas: um passo de formas novas mostra palavras de outras. */
  queryClient: QueryClient,
  { isAnswered = false } = {},
) =>
  render(
    <I18nProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <PreferencesContext value={{ preferences, update: nothing }}>
          <CourseLanguageContext value={languages}>
            {steps.map((step, index) => (
              <StepContext key={index} value={isAnswered ? answered(step) : controls}>
                <div data-testid="step">
                  {step?.type === 'content' && <ContentStep step={step.step} unit={unit} />}
                  {step?.type === 'exercise' && <ExerciseStep step={step} />}
                </div>
              </StepContext>
            ))}
          </CourseLanguageContext>
        </PreferencesContext>
      </QueryClientProvider>
    </I18nProvider>,
  );
