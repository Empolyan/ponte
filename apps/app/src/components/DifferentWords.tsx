import type { WordDifference } from '@ponte/core';
import { Fragment } from 'react';
import { isKeptTogether } from './fitText.ts';

/** Pontuação antes e depois das palavras: não é dela que se fala. */
const ENDS = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{M}\p{N}]*)$/su;

/**
 * Um texto com as palavras de que se fala em destaque. Na resposta certa, uma faixa com um traço por
 * baixo: nem o azul da gramática nem o traço dos sinais em falta. No que a pessoa escreveu, um risco
 * por cima do que está a mais. Palavras seguidas ficam num só destaque.
 */
export function DifferentWords({
  text,
  differences,
}: {
  text: string;
  differences: readonly Pick<WordDifference, 'kind' | 'index'>[];
}) {
  const runs: { words: string[]; kind: 'extra' | 'answer' | null }[] = [];
  for (const [index, word] of text.trim().split(/\s+/).entries()) {
    const found = differences.find((difference) => difference.index === index);
    const kind = found ? (found.kind === 'extra' ? 'extra' : 'answer') : null;
    const last = runs.at(-1);
    if (last?.kind === kind) last.words.push(word);
    else runs.push({ words: [word], kind });
  }
  return runs.map(({ words, kind }, index) => {
    const run = words.join(' ');
    const [, before = '', inner = run, after = ''] = (kind && ENDS.exec(run)) ?? [];
    const content = inner.split(' ').map((word, position) => (
      <Fragment key={position}>
        {position > 0 && ' '}
        {isKeptTogether([{ text: word, marked: false }]) ? (
          <span className="whitespace-nowrap">{word}</span>
        ) : (
          word
        )}
      </Fragment>
    ));
    return (
      <Fragment key={index}>
        {index > 0 && ' '}
        {before}
        {kind === 'answer' ? (
          <mark
            // A faixa só ocupa a metade de baixo: não tapa a linha de cima.
            className="decoration-ink bg-transparent bg-linear-to-b from-transparent from-45% to-ink/16 to-45% box-decoration-clone text-inherit underline decoration-3 underline-offset-[0.16em]"
          >
            {content}
          </mark>
        ) : kind === 'extra' ? (
          <del className="decoration-wrong line-through decoration-3">{content}</del>
        ) : (
          content
        )}
        {after}
      </Fragment>
    );
  });
}
