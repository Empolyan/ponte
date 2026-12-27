import { useLingui } from '@lingui/react';
import type { GrammarNote } from '@ponte/core';
import type { ReactNode } from 'react';
import { BackBar } from '../../components/BackBar.tsx';
import { Chip } from '../../components/Chip.tsx';
import { Icon } from '../../components/Icon.tsx';
import { PhraseLine } from '../../components/PhraseLine.tsx';
import { plainRichText, targetParts } from '../../components/plainRichText.ts';
import { RichText } from '../../components/RichText.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { IconLink } from '../../components/TextLink.tsx';
import type { UnitRef } from '../course/content.ts';
import { usePathLabels } from '../course/usePathLabels.ts';
import { useScreenTitle } from '../shell/screenTitle.ts';
import { NoteTable } from './NoteTable.tsx';

export function GrammarNoteScreen({ note, unit }: { note: GrammarNote; unit: UnitRef }) {
  const { i18n } = useLingui();
  const pathLabels = usePathLabels();
  useScreenTitle(plainRichText(note.title));

  return (
    <>
      <BackBar back={<IconLink to="/grammar" icon="back" aria-label={i18n._('grammar.back')} />}>
        <Chip>{pathLabels.unit(unit)}</Chip>
      </BackBar>
      <article className="max-w-lesson px-gutter @container mx-auto w-full pb-10 lg:pb-16">
        <GrammarNoteBody note={note} />
      </article>
    </>
  );
}

interface GrammarNoteBodyProps {
  note: GrammarNote;
  /** Dentro de uma lição mostra o essencial; a explicação e a comparação ficam recolhidas no fim. */
  isLesson?: boolean;
}

export function GrammarNoteBody({ note, isLesson = false }: GrammarNoteBodyProps) {
  const { i18n } = useLingui();
  const explanation = note.explanation.map((paragraph) => (
    <p key={paragraph}>
      <RichText text={paragraph} />
    </p>
  ));
  const comparison = (
    <Section title={i18n._('grammar.comparison')}>
      <p>
        <RichText text={note.comparison} />
      </p>
    </Section>
  );
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <NoteTitle title={note.title} />
        <p className="text-title">
          <RichText text={note.summary} />
        </p>
        {!isLesson && explanation}
      </header>
      {note.tables.map((table) => (
        <NoteTable key={table.caption} table={table} />
      ))}
      {!isLesson && comparison}
      <Section title={i18n._('grammar.examples')}>
        <ul className="flex flex-col gap-4">
          {note.examples.map(({ target, source: meaning }) => (
            <li key={target}>
              <PhraseLine phrase={{ target, source: meaning }} />
            </li>
          ))}
        </ul>
      </Section>
      <Section title={i18n._('grammar.mistakes')}>
        <ul className="flex flex-col gap-6">
          {note.commonMistakes.map(({ wrong, right, why }) => (
            <li key={wrong} className="flex flex-col gap-1">
              <p className="@container flex items-center gap-2">
                <span className="text-wrong">
                  <Icon name="wrong" label={i18n._('grammar.wrong')} />
                </span>
                <span className="text-ink-soft">
                  <TargetText size="index" text={wrong} />
                </span>
              </p>
              <p className="@container flex items-center gap-2">
                <span className="text-correct">
                  <Icon name="correct" label={i18n._('grammar.right')} />
                </span>
                <TargetText size="index" text={right} />
              </p>
              <p className="mt-1">
                <RichText text={why} />
              </p>
            </li>
          ))}
        </ul>
      </Section>
      {isLesson && (
        <details className="group border-rule border-y">
          <summary className="min-h-touch hover:bg-rule/40 flex cursor-pointer list-none items-center justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden">
            <span className="font-strong">{i18n._('grammar.fullExplanation')}</span>
            <span className="text-ink-soft transition-transform group-open:rotate-180">
              <Icon name="expand" size="small" />
            </span>
          </summary>
          <div className="flex flex-col gap-8 pt-2 pb-6">
            <div className="flex flex-col gap-3">{explanation}</div>
            {comparison}
          </div>
        </details>
      )}
    </div>
  );
}

/** Num ecrã baixo, a palavra encolhe, para o título e o princípio do resumo se verem sem deslizar. */
const lowScreen = '[@media(max-height:44rem)]:[--text-target-word:2.5rem]';

/** A palavra em grande é a imagem do ecrã. Se o título não disser mais nada, é ela o título. */
function NoteTitle({ title }: { title: string }) {
  const words = targetParts(title).join(', ');
  if (words === plainRichText(title)) {
    return (
      <div className={lowScreen}>
        <TargetText as="h1" size="word" text={words} />
      </div>
    );
  }
  return (
    <>
      {words && (
        // O título a seguir já a diz.
        <div aria-hidden className={lowScreen}>
          <TargetText as="p" size="word" text={words} />
        </div>
      )}
      <h1 className="text-heading font-strong">
        <RichText text={title} isStrong />
      </h1>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-title font-strong">{title}</h2>
      {children}
    </section>
  );
}
