import { useLingui } from '@lingui/react';
import type { SupportedExercise } from '@ponte/core';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button.tsx';
import { useCourseLanguage } from '../../../components/courseLanguage.ts';
import { languageName } from '../../../i18n/index.ts';
import { focusHeading } from '../../shell/screenTitle.ts';
import { useSoundStatus } from '../../speech/speech.ts';
import { ExerciseReportLink } from '../ReportLink.tsx';
import { useStep } from '../step.ts';

const GateContext = createContext<() => void>(() => undefined);

interface SoundGateProps {
  exercise: SupportedExercise;
  instruction: string;
  /** O que se tem de ouvir para fazer o exercício. */
  texts: readonly string[];
  children: ReactNode;
}

/**
 * À frente dos exercícios de ouvir. Sem voz na língua-alvo, ou se a pessoa agora não puder ouvir,
 * explica e deixa saltar este exercício ou todos os que precisam de som.
 */
export function SoundGate({ exercise, instruction, texts, children }: SoundGateProps) {
  const { i18n } = useLingui();
  const { target } = useCourseLanguage();
  const { grade, skip, skipSound, isStrayTap } = useStep();
  const status = useSoundStatus(texts);
  /** `null` enquanto a pessoa não disser nada; `false` se mudou de ideias. */
  const [isQuiet, setIsQuiet] = useState<boolean | null>(null);
  const isMissing = status === 'missing';
  // Voltar atrás troca o ecrã todo: como num passo novo, o foco vai para o título.
  useEffect(() => {
    if (isQuiet === false) focusHeading();
  }, [isQuiet]);

  if (grade || (!isMissing && !isQuiet)) {
    return (
      <GateContext
        value={() => {
          if (!isStrayTap()) setIsQuiet(true);
        }}
      >
        {children}
      </GateContext>
    );
  }
  const language = languageName(target.code, i18n.locale);
  return (
    <div className="px-gutter flex flex-1 flex-col gap-8 pt-6 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] sm:flex-none sm:pt-12">
      <h1 className="font-strong">{instruction}</h1>
      <div role="status" className="my-auto flex flex-col gap-3">
        <p className="text-title font-strong">
          {isMissing ? i18n._('sound.missing.title') : i18n._('sound.quiet.title')}
        </p>
        <p>{isMissing ? i18n._('sound.missing.body', { language }) : i18n._('sound.quiet.body')}</p>
      </div>
      <div className="flex flex-col items-center gap-2">
        <Button autoFocus={isQuiet === true} onPress={skip}>
          {i18n._('sound.skip')}
        </Button>
        <Button variant="quiet" onPress={skipSound}>
          {i18n._('sound.skipAll')}
        </Button>
        {!isMissing && (
          <Button
            variant="quiet"
            onPress={() => {
              if (!isStrayTap()) setIsQuiet(false);
            }}
          >
            {i18n._('sound.back')}
          </Button>
        )}
        <ExerciseReportLink exercise={exercise} />
      </div>
    </div>
  );
}

/** «Agora não posso ouvir», ao fundo de um exercício de ouvir. */
export function CannotListen() {
  const { i18n } = useLingui();
  return (
    <Button variant="quiet" onPress={use(GateContext)}>
      {i18n._('sound.cannot')}
    </Button>
  );
}
