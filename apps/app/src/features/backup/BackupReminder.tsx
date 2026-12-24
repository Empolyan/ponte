import { useLingui } from '@lingui/react';
import { useEffect } from 'react';
import { Button } from '../../components/Button.tsx';
import { useProgressState, useToday } from '../progress/progress.ts';
import { isReminderDue, useBackupLog } from './backupLog.ts';
import { ExportMessage } from './messages.tsx';
import { useExport } from './useExport.ts';

/** Lembra de guardar uma cópia, no máximo num dia por mês. O browser pode apagar os dados do site. */
export function BackupReminder() {
  const { i18n } = useLingui();
  const { progress, problem } = useProgressState();
  const today = useToday();
  const { log, update } = useBackupLog();
  const { exportProgress, outcome } = useExport();
  // Se não dá para guardar nada, já há outro aviso.
  const isShown = log !== undefined && problem === null && isReminderDue(log, progress, today);
  const isNew = isShown && log.remindedOn !== today;
  useEffect(() => {
    if (isNew) update({ remindedOn: today, isDismissed: false });
  });
  return (
    <div className="text-note">
      {isShown && (
        <section className="border-rule border-t pt-4 pb-2">
          <p className="text-pretty">{i18n._('reminder.body')}</p>
          <div className="-ml-[min(0.75rem,var(--spacing-gutter))] flex flex-wrap">
            <Button variant="quiet" onPress={() => void exportProgress()}>
              {i18n._('reminder.export')}
            </Button>
            <Button
              variant="quiet"
              onPress={() => {
                update({ isDismissed: true });
              }}
            >
              {i18n._('reminder.dismiss')}
            </Button>
          </div>
        </section>
      )}
      <div role="status">
        {outcome && (
          <div className="border-rule border-t py-4">
            <ExportMessage outcome={outcome} />
          </div>
        )}
      </div>
    </div>
  );
}
