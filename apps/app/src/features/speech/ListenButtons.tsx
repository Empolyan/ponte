import { useLingui } from '@lingui/react';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { languageName } from '../../i18n/index.ts';
import { useSpeech, useVoice, type SpeechStatus } from './speech.ts';

interface ListenButtonsProps {
  /** Texto na língua-alvo, sem marcas. Uma lista lê-se com uma pausa entre as falas. */
  text: string | readonly string[];
  /** Sem voz: explica porquê, ou não mostra nada quando ouvir é só um extra. */
  whenMissing?: 'explain' | 'hide';
  /** Botões grandes, para quando ouvir é o exercício. */
  isLarge?: boolean;
}

/** «Ouvir» e «Ouvir devagar». */
export function ListenButtons({
  text,
  whenMissing = 'explain',
  isLarge = false,
}: ListenButtonsProps) {
  const { i18n } = useLingui();
  const { status, playing, speak } = useSpeech();
  const texts = typeof text === 'string' ? [text] : text;
  const isDisabled = status === 'waiting' || status === 'missing';
  if (isDisabled && whenMissing === 'hide') return null;
  const variant = isLarge ? 'soundLarge' : 'sound';
  return (
    <div>
      <div className={isLarge ? 'flex flex-wrap gap-3' : 'flex flex-wrap'}>
        <Button
          variant={variant}
          isDisabled={isDisabled}
          isPlaying={playing?.speed === 'normal'}
          onPress={() => {
            speak(texts, 'normal');
          }}
        >
          {i18n._('action.listen')}
        </Button>
        <Button
          variant={variant}
          isSlow
          isDisabled={isDisabled}
          isPlaying={playing?.speed === 'slow'}
          onPress={() => {
            speak(texts, 'slow');
          }}
        >
          {i18n._('action.listenSlow')}
        </Button>
      </div>
      <SpeechMessage status={status} />
    </div>
  );
}

/** Explica porque não se ouve nada. A zona está sempre montada, para a mensagem ser anunciada. */
export function SpeechMessage({ status }: { status: SpeechStatus }) {
  const { i18n } = useLingui();
  const { code } = useCourseLanguage().target;
  return (
    <p role="status" className="text-note">
      {status === 'missing' &&
        i18n._('speech.missing', { language: languageName(code, i18n.locale) })}
      {status === 'failed' && i18n._('speech.failed')}
    </p>
  );
}

/** Uma só explicação para um ecrã com vários botões de ouvir. */
export function VoiceNotice() {
  return <SpeechMessage status={useVoice().status} />;
}

/** Botão só com o ícone, ao lado da frase que lê. `describedBy` é o id dessa frase. */
export function ListenIcon({ text, describedBy }: { text: string; describedBy: string }) {
  const { i18n } = useLingui();
  const { status, playing, speak } = useSpeech();
  if (status === 'missing') return null;
  return (
    <Button
      variant="icon"
      icon="sound"
      aria-label={i18n._('action.listen')}
      aria-describedby={describedBy}
      isDisabled={status === 'waiting'}
      isPlaying={playing !== null}
      onPress={() => {
        speak([text]);
      }}
    />
  );
}
