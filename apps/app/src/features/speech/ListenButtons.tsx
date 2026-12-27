import { useLingui } from '@lingui/react';
import type { Side } from '@ponte/core';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { languageName } from '../../i18n/index.ts';
import { useSoundStatus, useSpeech, type Speech, type SpeechStatus } from './speech.ts';

interface ListenButtonsProps {
  /** Texto na língua-alvo, sem marcas. Uma lista lê-se com uma pausa entre as falas. */
  text: string | readonly string[];
  /** Sem voz: explica porquê, ou não mostra nada quando ouvir é só um extra. */
  whenMissing?: 'explain' | 'hide';
  /** Botões grandes, para quando ouvir é o exercício. */
  isLarge?: boolean;
  /** Som partilhado com o resto do ecrã, para se saber em que fala vai. */
  speech?: Speech;
  /**
   * De que texto se trata, para quem não vê o ecrã: há outros botões de ouvir à volta. Um ditado não o
   * leva, porque dizia a resposta.
   */
  about?: { text: string; side: Side };
}

/** Continua o nome de um botão de ouvir, sem se ver, na língua do texto que ele lê. */
function About({ text, side }: { text: string; side: Side }) {
  const { target, source } = useCourseLanguage();
  return (
    <>
      {' '}
      <span lang={side === 'target' ? target.code : source} className="sr-only">
        {text}
      </span>
    </>
  );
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
  about,
}: ListenButtonsProps) {
  const { i18n } = useLingui();
  const own = useSpeech();
  const { hasFailed, speak, ...rest } = speech ?? own;
  const playing = rest.playing?.key === ALL ? rest.playing : null;
  const texts = typeof text === 'string' ? [text] : text;
  const status = useSoundStatus(texts);
  const isDisabled = status !== 'ready';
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
          {about && <About {...about} />}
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
          {about && <About {...about} />}
        </Button>
      </div>
      <SpeechMessage status={status === 'ready' && hasFailed ? 'failed' : status} />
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
  return <SpeechMessage status={useSoundStatus()} />;
}

interface ListenIconProps {
  /** Uma lista lê-se com uma pausa entre as falas. */
  text: string | readonly string[];
  speech: Speech;
  /** Posição da fala, num som partilhado por várias. */
  line?: number;
}

/** Botão só com o ícone, ao lado da frase que lê. */
export function ListenIcon({ text, speech, line = 0 }: ListenIconProps) {
  const { i18n } = useLingui();
  const { playing, speak } = speech;
  const texts = typeof text === 'string' ? [text] : text;
  const status = useSoundStatus(texts);
  const key = String(line);
  if (status === 'missing') return null;
  return (
    <Button
      variant="icon"
      icon="sound"
      isDisabled={status === 'waiting'}
      isPlaying={playing?.key === key}
      onPress={() => {
        speak(texts, 'normal', key);
      }}
    >
      <span className="sr-only">{i18n._('action.listen')}</span>
      <About text={texts.join(', ')} side="target" />
    </Button>
  );
}
