import { I18nProvider } from '@lingui/react';
import type { SessionStep, Unit } from '@ponte/core';
import { render } from '@testing-library/react';
import { CourseLanguageContext } from '../components/courseLanguage.ts';
import { ContentStep } from '../features/lesson/ContentStep.tsx';
import { ExerciseStep } from '../features/lesson/ExerciseStep.tsx';
import { StepContext, type StepControls } from '../features/lesson/step.ts';
import { PreferencesContext, readPreferences } from '../features/preferences/preferences.ts';
import { i18n } from '../i18n/index.ts';
import { createMemoryStorage } from '../storage/memoryStorage.ts';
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

/** Mostra de uma vez todos os passos de uma sessão, por responder. */
export const renderSteps = (steps: readonly (SessionStep | null)[], unit: Unit) =>
  render(
    <I18nProvider i18n={i18n}>
      <PreferencesContext value={{ preferences, update: nothing }}>
        <CourseLanguageContext value={languages}>
          <StepContext value={controls}>
            {steps.map((step, index) => (
              <div key={index} data-testid="step">
                {step?.type === 'content' && <ContentStep step={step.step} unit={unit} />}
                {step?.type === 'exercise' && <ExerciseStep step={step} />}
              </div>
            ))}
          </StepContext>
        </CourseLanguageContext>
      </PreferencesContext>
    </I18nProvider>,
  );
