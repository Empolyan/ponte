import { useLingui } from '@lingui/react';
import type { FieldGrade } from '@ponte/core';
import { Fragment } from 'react';
import { useCourseLanguage } from '../../components/courseLanguage.ts';

/** O que a pessoa escreveu, com as palavras a que faltam sinais sublinhadas. */
export function WrittenAnswer({ field, label }: { field: FieldGrade; label?: string }) {
  const { i18n } = useLingui();
  const { target, source } = useCourseLanguage();
  const { given, answer, side, result } = field;
  const isTarget = side === 'target';
  const lang = isTarget ? target.code : source;
  const plain = (word = '') =>
    word
      .normalize('NFC')
      .toLocaleLowerCase(lang)
      .replace(/[^\p{L}\p{N}]/gu, '');
  const split = (text: string) => text.trim().split(/\s+/);
  const written = split(given);
  const expected = split(answer);
  // Com um hífen trocado por um espaço, as palavras deixam de estar alinhadas: não se sublinha.
  const isAligned = result === 'almost' && written.length === expected.length;
  return (
    <div className="my-auto pt-8 pb-2">
      <p className="text-note text-ink-soft">{label ?? i18n._('exercise.yourAnswer')}</p>
      {given.trim() === '' ? (
        <p>{i18n._('feedback.noAnswer')}</p>
      ) : (
        <p
          lang={lang}
          {...(isTarget && { dir: target.direction })}
          className={`wrap-anywhere ${
            isTarget
              ? 'font-target font-medium leading-(--leading-target) text-[length:min(var(--text-target-phrase),11.5cqi)]'
              : 'text-title'
          }`}
        >
          {written.map((word, index) => (
            <Fragment key={index}>
              {index > 0 && ' '}
              <span
                className={
                  isAligned && plain(word) !== plain(expected[index])
                    ? 'decoration-almost underline decoration-3 underline-offset-[0.16em]'
                    : ''
                }
              >
                {word}
              </span>
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
