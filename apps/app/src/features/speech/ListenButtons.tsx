import { useLingui } from '@lingui/react';
import { Button } from '../../components/Button.tsx';
import { languageName } from '../../i18n/index.ts';
import { useDemo } from '../demo/content.ts';
import { useSpeech } from './speech.ts';

/** «Ouvir» e «Ouvir devagar». `text` vem sem marcas. */
export function ListenButtons({ text }: { text: string }) {
  const { i18n } = useLingui();
  const { language } = useDemo();
  const { status, playing, speak } = useSpeech(text);
  const isDisabled = status === 'waiting' || status === 'missing';
  return (
    <div>
      <div className="flex flex-wrap">
        <Button
          variant="sound"
          isDisabled={isDisabled}
          isPlaying={playing === 'normal'}
          onPress={() => {
            speak('normal');
          }}
        >
          {i18n._('action.listen')}
        </Button>
        <Button
          variant="sound"
          isSlow
          isDisabled={isDisabled}
          isPlaying={playing === 'slow'}
          onPress={() => {
            speak('slow');
          }}
        >
          {i18n._('action.listenSlow')}
        </Button>
      </div>
      <p role="status" className="text-note">
        {status === 'missing' &&
          i18n._('speech.missing', { language: languageName(language.code, i18n.locale) })}
        {status === 'failed' && i18n._('speech.failed')}
      </p>
    </div>
  );
}
