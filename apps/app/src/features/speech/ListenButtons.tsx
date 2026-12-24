import { useLingui } from '@lingui/react';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { languageName } from '../../i18n/index.ts';
import { useSpeech, useVoice, type Speech, type SpeechStatus } from './speech.ts';

interface ListenButtonsProps {
  /** Texto na língua-alvo, sem marcas. Uma lista lê-se com uma pausa entre as falas. */
  text: string | readonly string[];
  /** Sem voz: explica porquê, ou não mostra nada quando ouvir é só um extra. */
  whenMissing?: 'explain' | 'hide';
  /** Botões grandes, para quando ouvir é o exercício. */
  isLarge?: boolean;
  /** Som partilhado com o resto do ecrã, para se saber em que fala vai. */
  speech?: Speech;
}
/** Chave do som que lê tudo, quando o som é partilhado. */
const ALL = 'all';

/** Posição da fala que está a tocar num ecrã com som partilhado. */
export const playingLine = ({ playing }: Speech) =>
  playing && (playing.key === ALL ? playing.index : Number(playing.key));

/** «Ouvir» e «Ouvir devagar». */
export function ListenButtons({
  text,
  whenMissing = 'explain',
  isLarge = false,
  speech,
}: ListenButtonsProps) {
  const { i18n } = useLingui();
  const own = useSpeech();
  const { status, speak, ...rest } = speech ?? own;
  const playing = rest.playing?.key === ALL ? rest.playing : null;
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
            speak(texts, 'normal', ALL);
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
            speak(texts, 'slow', ALL);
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

interface ListenIconProps {
  text: string;
  describedBy: string;
  /** Som partilhado por várias falas e a posição desta. */
  shared?: { speech: Speech; line: number };
}

/** Botão só com o ícone, ao lado da frase que lê. `describedBy` é o id dessa frase. */
export function ListenIcon({ text, describedBy, shared }: ListenIconProps) {
  const { i18n } = useLingui();
  const own = useSpeech();
  const { status, playing, speak } = shared?.speech ?? own;
  const key = String(shared?.line ?? 0);
  if (status === 'missing') return null;
  return (
    <Button
      variant="icon"
      icon="sound"
      aria-label={i18n._('action.listen')}
      aria-describedby={describedBy}
      isDisabled={status === 'waiting'}
      isPlaying={playing?.key === key}
      onPress={() => {
        speak([text], 'normal', key);
      }}
    />
  );
}
