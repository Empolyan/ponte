import type { Phrase } from '@ponte/core';
import { ListenIcon, SpeechMessage } from '../features/speech/ListenButtons.tsx';
import { useSpeech, type Speech } from '../features/speech/speech.ts';
import { useCourseLanguage } from './courseLanguage.ts';
import { TargetText } from './TargetText.tsx';

interface PhraseLineProps {
  phrase: Pick<Phrase, 'target' | 'source'>;
  size?: 'index' | 'phrase';
  /** Esconde a tradução. */
  isTargetOnly?: boolean;
  /** Som partilhado por várias falas e a posição desta. */
  shared?: { speech: Speech; line: number };
}

/** Frase na língua-alvo com a tradução por baixo e o botão de ouvir ao lado. */
export function PhraseLine({
  phrase,
  size = 'phrase',
  isTargetOnly = false,
  shared,
}: PhraseLineProps) {
  const { source } = useCourseLanguage();
  const own = useSpeech();
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <TargetText as="p" size={size} text={phrase.target} />
          {!isTargetOnly && <p lang={source}>{phrase.source}</p>}
        </div>
        <span className="-mr-[min(0.75rem,var(--spacing-gutter))] shrink-0">
          <ListenIcon
            text={phrase.target}
            speech={shared?.speech ?? own}
            line={shared?.line ?? 0}
          />
        </span>
      </div>
      {/* Num som partilhado, quem o diz é o botão que lê tudo. */}
      {!shared && <SpeechMessage status={own.hasFailed ? 'failed' : 'ready'} />}
    </>
  );
}
