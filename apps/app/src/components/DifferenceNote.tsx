import { Trans } from '@lingui/react';
import type { Side, WordDifference } from '@ponte/core';
import { Fragment, type ReactNode } from 'react';
import { SideText } from './SideText.tsx';

/**
 * O que `DifferentWords` mostra, por palavras. O que o destaque já diz fica só para leitores de ecrã. O
 * resto lê-se também no ecrã: uma palavra a mais não está na resposta certa, e a que está noutro sítio
 * a pessoa até a escreveu.
 */
export function DifferenceNote({
  differences,
  side,
  isExtraStruck = false,
}: {
  differences: readonly WordDifference[];
  side: Side;
  /** A palavra a mais está riscada mesmo ao lado: não é preciso escrevê-la. */
  isExtraStruck?: boolean;
}) {
  // Uma palavra que falhou em dois sítios diz-se uma vez.
  const list = (found: readonly WordDifference[]): ReactNode =>
    [...new Set(found.map(({ word }) => word))].map((word, position) => (
      <Fragment key={word}>
        {position > 0 && ', '}
        <SideText text={word} side={side} />
      </Fragment>
    ));
  const extra = differences.filter(({ kind }) => kind === 'extra');
  const others = differences.filter(({ kind }) => kind !== 'extra');
  return (
    <>
      {others.length > 0 && (
        <span className="sr-only">
          <Trans id="feedback.different" values={{ words: list(others) }} />{' '}
        </span>
      )}
      {extra.length > 0 && (
        <span className={isExtraStruck ? 'sr-only' : 'text-note block'}>
          <Trans id="feedback.extra" values={{ words: list(extra) }} />{' '}
        </span>
      )}
      {others.some(({ kind }) => kind === 'moved') && (
        <span className="text-note block">
          <Trans id="feedback.order" />
        </span>
      )}
    </>
  );
}
