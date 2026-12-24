import { useLingui } from '@lingui/react';
import type { VocabItem } from '@ponte/core';
import { BackBar } from '../../components/BackBar.tsx';
import { Chip } from '../../components/Chip.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { PhraseLine } from '../../components/PhraseLine.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { IconLink } from '../../components/TextLink.tsx';
import { useProgress } from '../progress/progress.ts';
import { useScreenTitle } from '../shell/screenTitle.ts';
import { ListenButtons } from '../speech/ListenButtons.tsx';
import { useWordLabels, wordState } from './labels.ts';
import { WordFormList, WordNotes } from './WordDetails.tsx';

export function WordScreen({ item, unitNumber }: { item: VocabItem; unitNumber: number }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { states, grammar } = useWordLabels();
  const state = wordState(useProgress(), item.id);
  useScreenTitle(item.target);

  return (
    <>
      <BackBar back={<IconLink to="/words" icon="back" aria-label={i18n._('words.back')} />}>
        <Chip>{i18n._('unit.number', { number: unitNumber })}</Chip>
        <Chip>{states[state]}</Chip>
      </BackBar>
      <article className="max-w-lesson px-gutter mx-auto w-full pb-10 lg:pb-16">
        <TargetText as="h1" size="hero" text={item.marks?.target ?? item.target} />
        <p className="flex flex-wrap items-baseline gap-x-3">
          <strong lang={source} className="text-title font-strong">
            {item.translations.join(', ')}
          </strong>
          <span className="text-note text-ink-soft">{grammar(item)}</span>
        </p>
        <ListenButtons text={item.target} />
        <div className="mt-2">
          <WordFormList item={item} />
        </div>
        <WordNotes item={item} />
        <section className="@container mt-6">
          <h2 className="text-note text-ink-soft">
            {i18n._('word.examples', { count: item.examples.length })}
          </h2>
          <ul className="flex flex-col gap-3">
            {item.examples.map((example) => (
              <li key={example.target}>
                <PhraseLine phrase={example} />
              </li>
            ))}
          </ul>
        </section>
      </article>
    </>
  );
}
