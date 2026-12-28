import { Trans } from '@lingui/react';
import { findOtherWord, type FieldGrade, type OtherWord } from '@ponte/core';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { TargetText } from '../../components/TargetText.tsx';
import { useKnownWords } from '../course/learned.ts';
import { useWordLabels } from './labels.ts';

/**
 * «Quase certo», mas o que ficou escrito sem o sinal também é uma palavra: `fata` em vez de `fată`.
 * Conta como acerto, e aqui diz-se o que mudou (ADR-029).
 */
export function OtherWords({ fields }: { fields: readonly Pick<FieldGrade, 'side' | 'words'>[] }) {
  const { target } = useCourseLanguage();
  const known = useKnownWords();
  const found = fields
    .filter(({ side }) => side === 'target')
    .flatMap(({ words }) => words)
    .flatMap((issue) => findOtherWord(issue, known.values(), target.code) ?? []);
  // A mesma palavra em duas lacunas diz-se uma vez.
  const unique = found.filter(
    ({ typed }, index) => found.findIndex((other) => other.typed === typed) === index,
  );
  return unique.map((other) => (
    <p key={other.typed} className="@container mt-1">
      <Message {...other} />
    </p>
  ));
}

function Message({ typed, item, form, isSameWord }: OtherWord) {
  const { source } = useCourseLanguage();
  const { forms } = useWordLabels();
  const label = form && forms[form];
  const written = <TargetText text={typed} />;
  if (!isSameWord) {
    const values = {
      typed: written,
      translation: <span lang={source}>{item.translations[0]}</span>,
    };
    return <Trans id="mark.otherWord" values={values} />;
  }
  if (label) {
    const values = { typed: written, form: label.toLocaleLowerCase(source) };
    return <Trans id="mark.otherForm" values={values} />;
  }
  const values = { typed: written, word: <TargetText text={item.target} /> };
  return <Trans id="mark.baseForm" values={values} />;
}
