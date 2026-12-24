import { useLingui } from '@lingui/react';
import type { Dialogue } from '@ponte/core';
import { useEffect, useRef } from 'react';
import { playingLine } from '../features/speech/ListenButtons.tsx';
import type { Speech } from '../features/speech/speech.ts';
import { useCourseLanguage } from './courseLanguage.ts';
import { Icon } from './Icon.tsx';
import { PhraseLine } from './PhraseLine.tsx';

interface DialogueLinesProps {
  dialogue: Pick<Dialogue, 'speakers' | 'lines'>;
  hasTranslation: boolean;
  /** O mesmo som do botão que lê o diálogo todo. */
  speech: Speech;
}

/**
 * Falas de um diálogo. Quem não falou primeiro fica recolhido, para se seguir a conversa. A fala que
 * está a tocar leva um traço ao lado e as ondas junto ao nome.
 */
export function DialogueLines({ dialogue, hasTranslation, speech }: DialogueLinesProps) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { speakers, lines } = dialogue;
  const playing = playingLine(speech);
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (playing !== null) listRef.current?.children[playing]?.scrollIntoView({ block: 'nearest' });
  }, [playing]);
  return (
    <ol ref={listRef} className="border-ink border-t-2">
      {lines.map((line, index) => {
        const speaker = speakers.find(({ id }) => id === line.speaker);
        const isFirst = line.speaker === lines[0]?.speaker;
        const isPlaying = index === playing;
        return (
          <li
            key={line.id}
            {...(isPlaying && { 'aria-current': true })}
            className={`border-rule relative scroll-mt-(--lesson-top) border-b py-3 ${isFirst ? '' : 'pl-[min(2.5rem,8vw)]'} ${
              isPlaying
                ? 'before:bg-ink before:absolute before:inset-y-2 before:-left-[min(0.75rem,3vw)] before:w-1'
                : ''
            }`}
          >
            <p className="text-note text-ink-soft font-strong flex items-center gap-2">
              <span lang={source}>{speaker?.name}</span>
              {isPlaying && (
                <span className="text-ink">
                  <Icon name="sound" size="small" isPlaying label={i18n._('dialogue.playing')} />
                </span>
              )}
            </p>
            <PhraseLine
              phrase={line}
              size="index"
              isTargetOnly={!hasTranslation}
              shared={{ speech, line: index }}
            />
          </li>
        );
      })}
    </ol>
  );
}
