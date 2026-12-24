import type { Dialogue } from '@ponte/core';
import { useCourseLanguage } from './courseLanguage.ts';
import { PhraseLine } from './PhraseLine.tsx';

interface DialogueLinesProps {
  dialogue: Pick<Dialogue, 'speakers' | 'lines'>;
  hasTranslation: boolean;
}

/** Falas de um diálogo. Quem não falou primeiro fica recolhido, para se seguir a conversa. */
export function DialogueLines({ dialogue, hasTranslation }: DialogueLinesProps) {
  const { source } = useCourseLanguage();
  const { speakers, lines } = dialogue;
  return (
    <ol className="border-ink border-t-2">
      {lines.map((line) => {
        const speaker = speakers.find(({ id }) => id === line.speaker);
        const isFirst = line.speaker === lines[0]?.speaker;
        return (
          <li
            key={line.id}
            className={`border-rule border-b py-3 ${isFirst ? '' : 'pl-[min(2.5rem,8vw)]'}`}
          >
            <p lang={source} className="text-note text-ink-soft font-strong">
              {speaker?.name}
            </p>
            <PhraseLine phrase={line} size="index" isTargetOnly={!hasTranslation} />
          </li>
        );
      })}
    </ol>
  );
}
