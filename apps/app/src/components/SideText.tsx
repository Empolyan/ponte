import type { Side, WordDifference } from '@ponte/core';
import { useCourseLanguage } from './courseLanguage.ts';
import { DifferentWords } from './DifferentWords.tsx';
import { TargetText, type TargetTextSize } from './TargetText.tsx';

interface SideTextProps {
  text: string;
  side: Side;
  /** Tamanho quando está na língua-alvo. */
  size?: TargetTextSize;
  as?: 'span' | 'p';
  className?: string;
  /** Palavras em destaque: onde a resposta falhou. */
  differences?: readonly WordDifference[];
}

/** Texto do curso que tanto pode estar numa língua como na outra, sempre com o `lang` certo. */
export function SideText({
  text,
  side,
  size = 'inline',
  as: Tag = 'span',
  className,
  differences = [],
}: SideTextProps) {
  const { source } = useCourseLanguage();
  const content =
    differences.length > 0 ? <DifferentWords text={text} differences={differences} /> : null;
  if (side === 'target') {
    return (
      <TargetText as={Tag} size={size} text={text}>
        {content}
      </TargetText>
    );
  }
  return (
    <Tag lang={source} className={`whitespace-pre-line ${className ?? ''}`}>
      {content ?? text}
    </Tag>
  );
}
