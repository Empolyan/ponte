import { useLingui } from '@lingui/react';
import { plainText } from '@ponte/core';
import { useState, type ReactNode } from 'react';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { Checkbox } from '../../components/Checkbox.tsx';
import { Chip } from '../../components/Chip.tsx';
import { Icon, iconNames } from '../../components/Icon.tsx';
import { LetterHint } from '../../components/LetterHint.tsx';
import { Page } from '../../components/Page.tsx';
import { ProgressThread } from '../../components/ProgressThread.tsx';
import { RichText } from '../../components/RichText.tsx';
import { StatRow } from '../../components/StatRow.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { TextField } from '../../components/TextField.tsx';
import { ButtonLink, ExternalLink, TextLink } from '../../components/TextLink.tsx';
import { WordForms } from '../../components/WordForms.tsx';
import { Forecast } from '../review/Forecast.tsx';
import { ThemeControl } from '../settings/ThemeControl.tsx';
import { useScreenTitle } from '../shell/screenTitle.ts';
import { useWordLabels } from '../words/labels.ts';
import { useDemo } from './demo.ts';
import {
  ChoiceExample,
  DialogueExample,
  FeedbackExamples,
  FieldResultsExample,
  PairExample,
  PieceExample,
  WritingExample,
} from './ExerciseExamples.tsx';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-rule flex flex-col gap-6 border-t pt-6">
      <h2 className="text-title font-strong">{title}</h2>
      {children}
    </section>
  );
}

export function DesignScreen() {
  const { i18n } = useLingui();
  const demo = useDemo();
  const { states, forms } = useWordLabels();
  useScreenTitle(i18n._('design.title'));
  const [sample, setSample] = useState(demo.units[2]?.title ?? '');
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isChecked, setIsChecked] = useState(true);
  const word = demo.vocab.find(({ item }) => item.id === 'demo.v.casa');

  return (
    <Page>
      <h1 className="text-heading font-strong">{i18n._('design.title')}</h1>
      <ThemeControl />

      <Section title={i18n._('design.target')}>
        <TextField
          isTarget
          label={i18n._('design.target.try')}
          description={i18n._('design.target.hint')}
          value={sample}
          onChange={setSample}
        />
        {sample.trim() !== '' && (
          <div data-testid="samples" className="flex flex-col gap-6">
            <TargetText as="p" size="hero" text={sample} />
            <TargetText as="p" size="title" text={sample} />
            <TargetText as="p" size="word" text={sample} />
            <TargetText as="p" size="form" text={sample} />
            <TargetText as="p" size="phrase" text={sample} />
            <TargetText as="p" size="option" text={sample} />
            <TargetText as="p" size="index" text={sample} />
            <TargetText as="p" text={sample} />
            {/* No meio de um título em português. */}
            <p className="text-heading font-strong">
              <RichText text={`[[${plainText(sample)}]]`} isStrong />
            </p>
          </div>
        )}
      </Section>

      {word && (
        <Section title={i18n._('design.forms')}>
          <TargetText as="p" size="hero" text={word.headword} />
          <WordForms
            forms={word.forms.map(({ form, target, source }) => ({
              label: forms[form] ?? '',
              target,
              source,
            }))}
          />
        </Section>
      )}

      <Section title={i18n._('design.buttons')}>
        <div className="flex flex-wrap items-center gap-3">
          <Button>{i18n._('action.continue')}</Button>
          <Button isDisabled>{i18n._('action.check')}</Button>
          <Button variant="secondary">{i18n._('action.review')}</Button>
          <Button variant="quiet">{i18n._('action.dontKnow')}</Button>
          <Button variant="secondary" isDisabled>
            {i18n._('action.review')}
          </Button>
          <Button variant="icon" icon="close" aria-label={i18n._('action.close')} />
          <ButtonLink to="/design" variant="secondary">
            {i18n._('design.buttonLink')}
          </ButtonLink>
        </div>
        <div className="flex flex-wrap">
          <Button
            variant="sound"
            isPlaying={isPlaying}
            onPress={() => {
              setIsPlaying(!isPlaying);
            }}
          >
            {i18n._('action.listen')}
          </Button>
          <Button variant="sound" isSlow>
            {i18n._('action.listenSlow')}
          </Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="soundLarge">{i18n._('action.listen')}</Button>
          <Button variant="soundLarge" isSlow>
            {i18n._('action.listenSlow')}
          </Button>
        </div>
        <div className="flex flex-wrap gap-x-6">
          <TextLink to="/about">{i18n._('nav.about')}</TextLink>
          <ExternalLink href="https://github.com/Empolyan/ponte">
            {i18n._('about.source')}
          </ExternalLink>
        </div>
      </Section>

      <Section title={i18n._('design.icons')}>
        <div className="flex flex-wrap gap-4">
          {iconNames.map((name) => (
            <Icon key={name} name={name} />
          ))}
        </div>
      </Section>

      <Section title={i18n._('design.progress')}>
        <ProgressThread value={3} max={10} showCount label={i18n._('progress.lesson')} />
        <ol className="@container flex flex-col">
          {demo.units.slice(1, 4).map((unit) => (
            <li key={unit.id} className="flex flex-wrap items-baseline gap-x-2 py-2">
              <TargetText text={unit.title} size="index" />
              <ProgressThread value={unit.lessonsDone} max={unit.lessons} />
              <span className="text-note">
                {i18n._('progress.count', { value: unit.lessonsDone, max: unit.lessons })}
              </span>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={i18n._('design.review')}>
        {/* A pista de `cu plăcere`. */}
        <LetterHint
          words={[
            { first: 'c', length: 2 },
            { first: 'p', length: 7 },
          ]}
        />
        <Forecast days={[5, 12, 0]} />
        <dl className="border-ink border-t-2">
          <StatRow label={i18n._('progress.learned')}>{23}</StatRow>
        </dl>
      </Section>

      <Section title={i18n._('design.card')}>
        <Card>
          <p className="font-strong">
            <RichText text={demo.grammar[1]?.note.title ?? ''} />
          </p>
          <p className="mt-2 flex flex-wrap gap-2">
            <Chip>{i18n._('unit.number', { number: 3 })}</Chip>
            <Chip>{states.learning}</Chip>
          </p>
        </Card>
      </Section>

      <Section title={i18n._('design.fields')}>
        <TextField label={i18n._('design.field.text')} value={note} onChange={setNote} />
        <TextField
          kind="search"
          label={i18n._('design.field.search')}
          value={query}
          onChange={setQuery}
        />
        <TextField
          isDisabled
          label={i18n._('design.field.disabled')}
          value={i18n._('app.name')}
          onChange={setNote}
        />
        <Checkbox
          isSelected={isChecked}
          onChange={setIsChecked}
          description={i18n._('import.goal', { goal: 10 })}
        >
          {i18n._('import.preferences')}
        </Checkbox>
      </Section>

      <Section title={i18n._('design.choice')}>
        <ChoiceExample demo={demo} />
      </Section>
      <Section title={i18n._('design.writing')}>
        <WritingExample demo={demo} />
      </Section>
      <Section title={i18n._('design.pieces')}>
        <PieceExample demo={demo} />
      </Section>
      <Section title={i18n._('design.pairs')}>
        <PairExample demo={demo} />
      </Section>
      <Section title={i18n._('design.dialogue')}>
        <DialogueExample demo={demo} />
      </Section>
      <Section title={i18n._('design.feedback')}>
        <FeedbackExamples demo={demo} />
        <FieldResultsExample demo={demo} />
      </Section>
    </Page>
  );
}
