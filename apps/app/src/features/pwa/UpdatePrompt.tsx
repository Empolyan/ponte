import { useLingui } from '@lingui/react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '../../components/Button.tsx';
import { reportRegistrationError } from './offlineStatus.ts';

/** Avisa quando há uma versão nova; só recarrega se a pessoa quiser. */
export function UpdatePrompt() {
  const { i18n } = useLingui();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisterError: reportRegistrationError });

  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-2xl">
      {needRefresh && (
        <div className="border-ink bg-paper m-4 flex flex-wrap items-center gap-3 rounded-control border-2 p-4">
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
