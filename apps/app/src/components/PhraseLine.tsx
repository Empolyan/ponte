import type { Phrase } from '@ponte/core';
import { useId } from 'react';
import { ListenIcon } from '../features/speech/ListenButtons.tsx';
import { useCourseLanguage } from './courseLanguage.ts';
import { TargetText } from './TargetText.tsx';

interface PhraseLineProps {
  phrase: Pick<Phrase, 'target' | 'source'>;
  size?: 'index' | 'phrase';
  /** Esconde a tradução. */
  isTargetOnly?: boolean;
}

/** Frase na língua-alvo com a tradução por baixo e o botão de ouvir ao lado. */
export function PhraseLine({ phrase, size = 'phrase', isTargetOnly = false }: PhraseLineProps) {
  const { source } = useCourseLanguage();
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <TargetText as="p" id={id} size={size} text={phrase.target} />
        {!isTargetOnly && <p lang={source}>{phrase.source}</p>}
      </div>
      <span className="-mr-[min(0.75rem,var(--spacing-gutter))] shrink-0">
        <ListenIcon text={phrase.target} describedBy={id} />
      </span>
    </div>
  );
}
