import { useLingui } from '@lingui/react';
import type { Dialogue, NewForm, SessionStep, Unit, VocabItem } from '@ponte/core';
import { useState, type ReactNode } from 'react';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { DialogueLines } from '../../components/DialogueLines.tsx';
import { PhraseLine } from '../../components/PhraseLine.tsx';
import { targetParts } from '../../components/plainRichText.ts';
import { RichText } from '../../components/RichText.tsx';
import { TargetText } from '../../components/TargetText.tsx';
import { refsOfForms, useCourse, useUnits } from '../course/content.ts';
import { GrammarNoteBody } from '../grammar/GrammarNoteScreen.tsx';
import { ListenButtons, ListenIcon, SpeechMessage, VoiceNotice } from '../speech/ListenButtons.tsx';
import { useSpeech } from '../speech/speech.ts';
import { WordFormList, WordNotes } from '../words/WordDetails.tsx';
import { ReportLink } from './ReportLink.tsx';
import { dialogueText, formsText, grammarText, vocabText } from './reportText.ts';
import { StepFrame } from './StepFrame.tsx';

type ContentStepData = Extract<SessionStep, { type: 'content' }>['step'];

/** Passos para ler e ouvir: palavras, formas novas, gramática, diálogo e dica. */
export function ContentStep({ step, unit }: { step: ContentStepData; unit: Unit }) {
  const { i18n } = useLingui();
  switch (step.type) {
    case 'vocab': {
      const items = step.items.flatMap((id) => unit.vocab.find((item) => item.id === id) ?? []);
      return (
        <ContentFrame id={step.id} text={vocabText(items)}>
          <h1 className="font-strong mb-4">{i18n._('step.words', { count: items.length })}</h1>
          <VocabList items={items} />
          <VoiceNotice />
        </ContentFrame>
      );
    }
    case 'forms': {
      const entries = step.items.flatMap((id) => unit.newForms.find((f) => f.id === id) ?? []);
      return <FormsStep id={step.id} entries={entries} />;
    }
    case 'grammar': {
      const note = unit.grammar.find(({ id }) => id === step.note);
      return (
        <ContentFrame id={step.id} text={note ? grammarText(note) : ''}>
          {note && <GrammarNoteBody note={note} isLesson />}
        </ContentFrame>
      );
    }
    case 'dialogue': {
      const dialogue = unit.dialogues.find(({ id }) => id === step.dialogue);
      return (
        <ContentFrame id={step.id} text={dialogue ? dialogueText(dialogue) : ''}>
          {dialogue && <DialogueStep dialogue={dialogue} />}
        </ContentFrame>
      );
    }
    case 'tip': {
      const [word] = targetParts(step.body);
      return (
        <ContentFrame id={step.id} text={`${step.title}\n${step.body}`}>
          <p className="text-note text-ink-soft">{i18n._('step.tip')}</p>
          {/* A palavra é a imagem do passo; o texto a seguir já a diz. */}
          {word && (
            <div aria-hidden>
              <TargetText as="p" size="word" text={word} />
            </div>
          )}
          <h1 className="text-heading font-strong">
            <RichText text={step.title} isStrong />
          </h1>
          <p className="mt-3 mb-2">
            <RichText text={step.body} />
          </p>
          {word && <ListenButtons text={word} whenMissing="hide" />}
        </ContentFrame>
      );
    }
  }
}

const ContentFrame = ({
  id,
  text,
  children,
}: {
  id: string;
  text: string;
  children: ReactNode;
}) => <StepFrame report={<ReportLink id={id} text={text} />}>{children}</StepFrame>;

function VocabList({ items }: { items: readonly VocabItem[] }) {
  const { source } = useCourseLanguage();
  return (
    <ul className="border-ink border-t-2">
      {items.map((item) => (
        <li key={item.id} className="border-rule @container border-b pt-4 pb-5">
          <TargetText as="h2" size="form" text={item.marks?.target ?? item.target} />
          <p lang={source} className="text-title font-strong">
            {item.translations.join(', ')}
          </p>
          <ListenButtons
            text={item.target}
            whenMissing="hide"
            about={{ text: item.target, side: 'target' }}
          />
          <WordFormList item={item} isCompact />
          <ul className="mt-3 flex flex-col gap-3">
            {item.examples.map((example) => (
              <li key={example.target}>
                <PhraseLine phrase={example} size="index" />
              </li>
            ))}
          </ul>
          <WordNotes item={item} />
        </li>
      ))}
    </ul>
  );
}

/** Formas novas de palavras que já se conhecem, muitas delas de unidades anteriores. */
function FormsStep({ id, entries }: { id: string; entries: readonly NewForm[] }) {
  const { i18n } = useLingui();
  const { refs } = useCourse();
  // A rota da lição já as carregou, mesmo que não estejam abertas.
  const units = useUnits(refsOfForms(refs, entries));
  const words = new Map(units.flatMap(({ unit }) => unit.vocab).map((item) => [item.id, item]));
  const found = entries.flatMap((entry) => {
    const word = words.get(entry.item);
    return word ? [{ entry, word }] : [];
  });
  return (
    <ContentFrame id={id} text={formsText(found)}>
      <h1 className="font-strong mb-4">{i18n._('step.forms', { count: found.length })}</h1>
      <ul className="border-ink border-t-2">
        {found.map(({ entry, word }) => (
          <NewFormRow key={entry.id} entry={entry} word={word} />
        ))}
      </ul>
      <VoiceNotice />
    </ContentFrame>
  );
}

function NewFormRow({
  entry: { forms, marks, examples },
  word,
}: {
  entry: NewForm;
  word: VocabItem;
}) {
  const { source } = useCourseLanguage();
  const speech = useSpeech();
  const texts = Object.values(forms);
  return (
    <li className="border-rule @container border-b pt-4 pb-5">
      <div className="flex items-end gap-2">
        {/* Uma só forma fica ao lado da palavra: vê-se logo o que mudou, e o passo é bem mais curto. */}
        <div
          className={`min-w-0 flex-1 ${
            texts.length === 1
              ? 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] items-end gap-x-6'
              : ''
          }`}
        >
          <div className="@container">
            <TargetText as="h2" size="index" text={word.marks?.target ?? word.target} />
            <p lang={source} className="text-ink-soft">
              {word.translations.join(', ')}
            </p>
          </div>
          <WordFormList item={{ forms, marks }} isCompact />
        </div>
        <span className="-mr-[min(0.75rem,var(--spacing-gutter))] shrink-0">
          <ListenIcon text={texts} speech={speech} />
        </span>
      </div>
      <SpeechMessage status={speech.hasFailed ? 'failed' : 'ready'} />
      {examples.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {examples.map((example) => (
            <li key={example.target}>
              <PhraseLine phrase={example} size="index" />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function DialogueStep({ dialogue }: { dialogue: Dialogue }) {
  const { i18n } = useLingui();
  const { source } = useCourseLanguage();
  const [hasTranslation, setHasTranslation] = useState(true);
  const speech = useSpeech();
  return (
    <>
      <p className="text-note text-ink-soft">{i18n._('step.dialogue')}</p>
      <h1 lang={source} className="text-heading font-strong mb-2">
        {dialogue.title}
      </h1>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <ListenButtons
          text={dialogue.lines.map(({ target }) => target)}
          speech={speech}
          about={{ text: dialogue.title, side: 'source' }}
        />
        <Button
          variant="secondary"
          onPress={() => {
            setHasTranslation(!hasTranslation);
          }}
        >
          {hasTranslation ? i18n._('dialogue.hide') : i18n._('dialogue.show')}
        </Button>
      </div>
      <DialogueLines dialogue={dialogue} hasTranslation={hasTranslation} speech={speech} />
    </>
  );
}
