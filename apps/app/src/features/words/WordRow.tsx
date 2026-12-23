import { Link } from '@tanstack/react-router';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { TargetText } from '../../components/TargetText.tsx';
import { useWordLabels, type Word } from './labels.ts';

/** Uma palavra numa lista, como a entrada de um índice. */
export function WordRow({ word }: { word: Word }) {
  const { source } = useCourseLanguage();
  const { states } = useWordLabels();
  return (
    <li className="border-rule border-b">
      <Link
        to="/words/$wordId"
        params={{ wordId: word.item.id }}
        className="hover:bg-rule/40 @container block py-3"
      >
        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
          <TargetText text={word.headword} size="index" />{' '}
          <span className="text-note text-ink-soft">{states[word.state]}</span>
        </span>{' '}
        <span lang={source} className="text-note text-ink-soft block">
          {word.item.translations.join(', ')}
        </span>
      </Link>
    </li>
  );
}
