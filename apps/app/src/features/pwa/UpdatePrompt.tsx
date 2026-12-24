import { useLingui } from '@lingui/react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../../components/Button.tsx';
import { reportRegistrationError } from './offlineStatus.ts';

/** Avisa quando há uma versão nova; só recarrega se a pessoa quiser. Empurra o ecrã, não o tapa. */
export function UpdatePrompt({ isPaused = false }: { isPaused?: boolean }) {
  const { i18n } = useLingui();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisterError: reportRegistrationError });

  return (
    <div role="status" className="bg-paper sticky top-0 z-20">
      {needRefresh && !isPaused && (
        <div className="border-ink max-w-book px-gutter mx-auto flex flex-wrap items-center gap-3 border-b-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <p className="grow">{i18n._('update.available')}</p>
          <Button
            variant="secondary"
            onPress={() => {
              setNeedRefresh(false);
            }}
          >
            {i18n._('update.later')}
          </Button>
          <Button variant="secondary" onPress={() => void updateServiceWorker(true)}>
            {i18n._('update.now')}
          </Button>
        </div>
      )}
    </div>
  );
}
