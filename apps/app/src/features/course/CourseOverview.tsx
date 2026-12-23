import { useLingui } from '@lingui/react';
import type { Course } from '@ponte/core';
import { languageName } from '../../i18n/index.ts';

export function CourseOverview({ course }: { course: Course }) {
  const { i18n } = useLingui();
  const { sourceLanguage, targetLanguage } = course;

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-ink-soft text-note">
          {i18n._('course.pair', {
            target: languageName(targetLanguage, i18n.locale),
            source: languageName(sourceLanguage, i18n.locale),
          })}
        </p>
        <h1 lang={sourceLanguage} className="text-heading font-strong text-balance">
          {course.title}
        </h1>
        <p lang={sourceLanguage} className="text-ink-soft text-body">
          {course.description}
        </p>
      </header>

      <ol aria-label={i18n._('course.levels')} className="flex flex-col gap-3">
        {course.levels.map(({ level, title, description, units }) => (
          <li key={level} className="border-rule bg-paper flex gap-4 rounded-control border p-4">
            <span className="font-strong text-title w-12 shrink-0">{level}</span>
            <div className="flex flex-col gap-1">
              <h2 lang={sourceLanguage} className="text-title font-strong">
                {title}
              </h2>
              <p lang={sourceLanguage} className="text-ink-soft">
                {description}
              </p>
              <p className="text-note">
                {units.length > 0
                  ? i18n._('course.level.units', { count: units.length })
                  : i18n._('course.level.comingSoon')}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </article>
  );
}
