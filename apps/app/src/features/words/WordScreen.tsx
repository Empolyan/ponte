import { useLingui } from '@lingui/react';
import { itemState, type VocabItem } from '@ponte/core';
import { BackBar } from '../../components/BackBar.tsx';
import { Chip } from '../../components/Chip.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { PhraseLine } from '../../components/PhraseLine.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { IconLink } from '../../components/TextLink.tsx';
import type { UnitRef } from '../course/content.ts';
import { useKnownWords } from '../course/learned.ts';
import { usePathLabels } from '../course/usePathLabels.ts';
import { relativeDay } from '../review/relativeDay.ts';
import { useAgenda } from '../review/useAgenda.ts';
import { useScreenTitle } from '../shell/screenTitle.ts';
import { ListenButtons } from '../speech/ListenButtons.tsx';
import { useWordLabels } from './labels.ts';
import { WordFormList, WordNotes } from './WordDetails.tsx';

export function WordScreen({ item: word, unit }: { item: VocabItem; unit: UnitRef }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const { states, grammar } = useWordLabels();
  const pathLabels = usePathLabels();
  const agenda = useAgenda();
  // Com as formas que as unidades seguintes lhe juntaram, até onde a pessoa chegou.
  const item = useKnownWords().get(word.id) ?? word;
  const state = itemState(agenda, item.id);
  useScreenTitle(item.target);

  /** Quando volta à revisão, em palavras. */
  const returnText = () => {
    const schedule = agenda.items.get(item.id);
    if (!schedule) return i18n._('word.notScheduled');
    if (schedule.isDue) return i18n._('word.dueToday');
    const days = (Date.parse(schedule.dueDay) - Date.parse(agenda.today)) / 86_400_000;
    return i18n._('word.returns', { when: relativeDay(days, i18n.locale) });
  };

  return (
    <>
      <BackBar back={<IconLink to="/words" icon="back" aria-label={i18n._('words.back')} />}>
        <Chip>{pathLabels.unit(unit)}</Chip>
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
        <ListenButtons text={item.target} about={{ text: item.target, side: 'target' }} />
        <p className="text-note text-ink-soft mt-1">{returnText()}</p>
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
