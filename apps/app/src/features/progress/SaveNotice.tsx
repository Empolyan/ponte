import { useLingui } from '@lingui/react';
import { Button } from '../../components/Button.tsx';
import { useProgressState, useProgressStore } from './progress.ts';

/**
 * Avisa, uma vez, quando o progresso não está a ser guardado. Se o que está guardado não se consegue
 * ler, é a pessoa que decide: a app nunca grava por cima sozinha.
 */
export function SaveNotice() {
  const { i18n } = useLingui();
  const { problem, isNoticeRead } = useProgressState();
  const { dismissNotice, startOver } = useProgressStore();
  const isShown = problem !== null && !isNoticeRead;
  const texts = {
    failed: i18n._('save.failed'),
    newer: i18n._('save.newer'),
    invalid: i18n._('save.invalid'),
  };
  return (
    <div role="status">
      {isShown && (
        <div className="border-ink max-w-book px-gutter mx-auto flex flex-col gap-3 border-b-2 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
          <p>{texts[problem]}</p>
          {problem !== 'failed' && <p className="text-note">{i18n._('save.startOver.body')}</p>}
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onPress={dismissNotice}>
              {problem === 'failed' ? i18n._('save.understood') : i18n._('save.studyAnyway')}
            </Button>
            {problem !== 'failed' && (
              <Button variant="secondary" onPress={() => void startOver()}>
                {i18n._('save.startOver')}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
