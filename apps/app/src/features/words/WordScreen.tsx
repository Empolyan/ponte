import { useLingui } from '@lingui/react';
import { BackBar } from '../../components/BackBar.tsx';
import { Chip } from '../../components/Chip.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { TargetText } from '../../components/TargetText.tsx';
import { IconLink } from '../../components/TextLink.tsx';
import { WordForms } from '../../components/WordForms.tsx';
import { useScreenTitle } from '../shell/screenTitle.ts';
import { ListenButtons } from '../speech/ListenButtons.tsx';
import { useWordLabels, type Word } from './labels.ts';

export function WordScreen({ word }: { word: Word }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { states, forms, grammar } = useWordLabels();
  const { item } = word;
  useScreenTitle(item.target);

  return (
    <>
      <BackBar back={<IconLink to="/words" icon="back" aria-label={i18n._('words.back')} />}>
        <Chip>{i18n._('unit.number', { number: word.unitNumber })}</Chip>
        <Chip>{states[word.state]}</Chip>
      </BackBar>
      <article className="max-w-lesson px-gutter mx-auto w-full pb-10 lg:pb-16">
        <TargetText as="h1" size="hero" text={word.headword} />
        <p className="flex flex-wrap items-baseline gap-x-3">
          <strong lang={source} className="text-title font-strong">
            {item.translations.join(', ')}
          </strong>
          <span className="text-note text-ink-soft">{grammar(item)}</span>
        </p>
        <ListenButtons text={item.target} />
        <div className="mt-2">
          <WordForms
            forms={word.forms.map(({ form, target, source: meaning }) => ({
              label: forms[form],
              target,
              source: meaning,
            }))}
          />
        </div>
        <section className="mt-4">
          <h2 className="text-note text-ink-soft">{i18n._('word.example')}</h2>
          <TargetText as="p" size="phrase" text={word.example} />
          <p lang={source}>{item.examples[0]?.source}</p>
        </section>
      </article>
    </>
  );
}
