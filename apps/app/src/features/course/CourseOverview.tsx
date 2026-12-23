import { useLingui } from '@lingui/react';
import type { Course } from '@ponte/core';
import { languageName } from '../../i18n/index.ts';

export function CourseOverview({ course }: { course: Course }) {
  const { i18n } = useLingui();
  const { sourceLanguage, targetLanguage } = course;

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-text-muted text-sm">
          {i18n._('course.pair', {
            target: languageName(targetLanguage, i18n.locale),
            source: languageName(sourceLanguage, i18n.locale),
          })}
        </p>
        <h1 lang={sourceLanguage} className="text-3xl font-semibold text-balance">
          {course.title}
        </h1>
        <p lang={sourceLanguage} className="text-text-muted text-lg">
          {course.description}
        </p>
      </header>

      <ol aria-label={i18n._('course.levels')} className="flex flex-col gap-3">
        {course.levels.map(({ level, title, description, units }) => (
          <li
            key={level}
            className="border-line bg-surface-raised flex gap-4 rounded-2xl border p-4"
          >
            <span className="bg-brand text-on-brand grid size-12 shrink-0 place-items-center rounded-xl font-semibold">
              {level}
            </span>
            <div className="flex flex-col gap-1">
              <h2 lang={sourceLanguage} className="text-lg font-semibold">
                {title}
              </h2>
              <p lang={sourceLanguage} className="text-text-muted">
                {description}
              </p>
              <p className="text-brand text-sm font-medium">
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
