import { I18nProvider } from '@lingui/react';
import languageData from '@ponte/content/languages/ro.json';
import { languageConfigSchema } from '@ponte/core';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CourseLanguageContext } from '../components/courseLanguage.ts';
import { i18n } from '../i18n/index.ts';

const language = { target: languageConfigSchema.parse(languageData), source: 'pt-PT' };

/** Mostra um componente dentro do curso de romeno em português. */
export const renderInCourse = (children: ReactNode) =>
  render(children, {
    wrapper: ({ children: content }) => (
      <I18nProvider i18n={i18n}>
        <CourseLanguageContext value={language}>{content}</CourseLanguageContext>
      </I18nProvider>
    ),
  });
