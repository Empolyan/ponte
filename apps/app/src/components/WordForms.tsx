import { parseMarks } from '@ponte/core';
import type { CSSProperties } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';
import { longestWord, splitWords } from './fitText.ts';
import { TargetText } from './TargetText.tsx';

export interface WordForm {
  /** Nome da forma, na língua da interface. Ex.: «Plural». */
  label: string;
  /** `[o] cas[ă]`: o que vem marcado e separado por espaço fica na coluna do artigo. */
  target: string;
  source?: string;
}

function splitArticle(target: string) {
  const [first] = parseMarks(target);
  const hasArticle = first?.marked && target.startsWith(`[${first.text}] `);
  return hasArticle
    ? { article: `[${first.text}]`, word: target.slice(first.text.length + 3) }
    : { article: null, word: target };
}

/** Formas de uma palavra alinhadas pelo radical: só o que muda se mexe. */
export function WordForms({ forms }: { forms: readonly WordForm[] }) {
  const { source } = useCourseLanguage();
  const rows = forms.map((form) => ({ ...form, ...splitArticle(form.target) }));
  // Todas as linhas têm o mesmo tamanho, para o radical ficar sempre no mesmo sítio.
  const widest = (texts: string[]) => longestWord(texts.flatMap(splitWords));
  const articles = rows.flatMap(({ article }) => article ?? []);
  const articleWidth = articles.length > 0 ? widest(articles) + 0.28 : 0;
  const lineWidth = articleWidth + widest(rows.map(({ word }) => word));
  return (
    <dl className="border-ink @container border-t-2">
      {rows.map(({ label, article, word, source: translation }) => (
        <div key={label} className="border-rule border-b py-2">
          <dt className="text-note text-ink-soft">{label}</dt>
          <dd className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span
              className="target-flow"
              style={
                {
                  '--fit': lineWidth,
                  '--fit-max': 'min(var(--text-target-form), 17cqi)',
                  '--fit-room': '100cqi',
                } as CSSProperties
              }
            >
              <span className="flex items-baseline">
                {articleWidth > 0 && (
                  <span className="shrink-0" style={{ width: `${articleWidth}em` }}>
                    {article && <TargetText text={article} size="inherit" />}{' '}
                  </span>
                )}
                <TargetText text={word} size="inherit" />
              </span>
            </span>
            {translation && (
              <span lang={source} className="ml-auto">
                {translation}
              </span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
