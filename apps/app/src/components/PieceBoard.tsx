import { useLingui } from '@lingui/react';
import { joinPieces } from '@ponte/core';
import { useRef } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';
import { TargetText } from './TargetText.tsx';

interface PieceBoardProps {
  /** Peças disponíveis; pode haver repetidas. */
  pieces: readonly string[];
  /** Posições das peças escolhidas, pela ordem da frase. */
  order: readonly number[];
  onChange: (order: readonly number[]) => void;
}

const pieceClass =
  'rounded-control border-outline hover:border-ink active:bg-rule min-h-touch min-w-touch max-w-full cursor-pointer border-2 px-3 pt-1 pb-1.5 transition-colors';

/**
 * Banco de palavras: tocar numa peça junta-a à frase, tocar outra vez tira-a. A peça usada continua
 * no sítio, vazia, para nada saltar e para o foco do teclado não se perder.
 */
export function PieceBoard({ pieces, order, onChange }: PieceBoardProps) {
  const { i18n } = useLingui();
  const { code } = useCourseLanguage().target;
  const bankRef = useRef<HTMLDivElement>(null);
  const remove = (position: number) => {
    onChange(order.filter((piece) => piece !== position));
  };
  const sentence = joinPieces(order.map((position) => pieces[position] ?? ''));

  return (
    <div className="@container flex flex-col gap-6">
      <div
        role="group"
        aria-label={i18n._('pieces.sentence')}
        className="border-ink flex min-h-[4.25rem] flex-wrap content-end items-end gap-2 border-b-2 pb-2"
      >
        {order.map((position) => (
          <button
            key={position}
            type="button"
            onClick={() => {
              remove(position);
              // Este botão desaparece: o foco segue para a peça, no banco.
              bankRef.current?.querySelectorAll('button')[position]?.focus();
            }}
            className={`${pieceClass} animate-enter`}
          >
            <TargetText text={pieces[position] ?? ''} size="index" />
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">
        {sentence && <span lang={code}>{sentence}</span>}
      </p>
      <div
        ref={bankRef}
        role="group"
        aria-label={i18n._('pieces.bank')}
        className="flex flex-wrap gap-2"
      >
        {pieces.map((piece, position) => {
          const isUsed = order.includes(position);
          return (
            <button
              key={position}
              type="button"
              aria-pressed={isUsed}
              onClick={() => {
                if (isUsed) remove(position);
                else onChange([...order, position]);
              }}
              className={`${pieceClass} ${isUsed ? 'border-dashed [&>*]:opacity-0' : ''}`}
            >
              <TargetText text={piece} size="index" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
