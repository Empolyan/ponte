import type { VocabItem } from '@ponte/core';
import { RichText } from '../../components/RichText.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { WordForms } from '../../components/WordForms.tsx';
import { useWordLabels } from './labels.ts';

/** Formas de uma palavra, pela ordem do conteúdo. `isCompact` é para dentro de uma lição. */
export function WordFormList({
  item,
  isCompact = false,
}: {
  item: Pick<VocabItem, 'forms' | 'marks'>;
  isCompact?: boolean;
}) {
  const labels = useWordLabels().forms;
  const forms = Object.entries(item.forms).flatMap(([key, text]) => {
    const label = labels[key];
    return label ? [{ key, label, target: item.marks?.[key] ?? text }] : [];
  });
  if (forms.length === 0) return null;
  if (!isCompact) return <WordForms forms={forms} />;
  return (
    <dl className="border-rule mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-x-6 border-t">
      {forms.map(({ key, label, target }) => (
        <div key={key} className="border-rule @container border-b py-2">
          <dt className="text-note text-ink-soft">{label}</dt>
          <dd>
            <TargetText size="index" text={target} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Notas: falsos amigos, uso, registo e pronúncia. */
export function WordNotes({ item }: { item: VocabItem }) {
  const labels = useWordLabels().notes;
  if (item.notes.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-col gap-2">
      {item.notes.map(({ kind, text }) => (
        <li key={text}>
          <strong className="text-note font-strong">{labels[kind]}</strong> <RichText text={text} />
        </li>
      ))}
    </ul>
  );
}
