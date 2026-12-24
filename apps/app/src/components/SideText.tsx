import type { Side } from '@ponte/core';
import { useCourseLanguage } from './courseLanguage.ts';
import { TargetText, type TargetTextSize } from './TargetText.tsx';

interface SideTextProps {
  text: string;
  side: Side;
  /** Tamanho quando está na língua-alvo. */
  size?: TargetTextSize;
  as?: 'span' | 'p';
  className?: string;
}

/** Texto do curso que tanto pode estar numa língua como na outra, sempre com o `lang` certo. */
export function SideText({
  text,
  side,
  size = 'inline',
  as: Tag = 'span',
  className,
}: SideTextProps) {
  const { source } = useCourseLanguage();
  if (side === 'target') return <TargetText as={Tag} size={size} text={text} />;
  return (
    <Tag lang={source} className={`whitespace-pre-line ${className ?? ''}`}>
      {text}
    </Tag>
  );
}
