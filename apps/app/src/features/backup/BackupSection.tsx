import { useLingui } from '@lingui/react';
import { useRef } from 'react';
import { FileTrigger } from 'react-aria-components';
import { Button } from '../../components/Button.tsx';
import { Card } from '../../components/Card.tsx';
import { useProgressState } from '../progress/progress.ts';
import { useBackupLog } from './backupLog.ts';
import { ImportDialog } from './ImportDialog.tsx';
import { ExportMessage, ImportMessage } from './messages.tsx';
import { useDayFormat } from './useDayFormat.ts';
import { useExport } from './useExport.ts';
import { useImport } from './useImport.ts';

/**
 * No Android, o tipo de um ficheiro depende da app de onde veio, e o que não fosse «JSON» aparecia
 * sem se poder escolher. Aí mostram-se todos.
 */
const fileTypes = /Android/.test(navigator.userAgent) ? undefined : ['application/json', '.json'];

/** Exportar e importar o progresso, nas Definições. */
export function BackupSection() {
  const { i18n } = useLingui();
  const formatDay = useDayFormat();
  const { progress, problem } = useProgressState();
  // Há progresso guardado, mas não se consegue ler: exportar explica porquê.
  const isUnreadable = problem === 'newer' || problem === 'invalid';
  const isEmpty = !isUnreadable && Object.keys(progress.lessons).length === 0;
  const { log } = useBackupLog();
  const { exportProgress, outcome, clear } = useExport();
  const { state, choose, cancel, join, replace } = useImport();
  const importRef = useRef<HTMLButtonElement>(null);
  return (
    <section className="mt-2 flex flex-col gap-3">
      <h2 className="text-title font-strong">{i18n._('backup.title')}</h2>
      <p>{i18n._('backup.body')}</p>
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          isDisabled={isEmpty}
          onPress={() => {
            // Só fica à vista o resultado da última coisa que se fez.
            cancel();
            void exportProgress();
          }}
        >
          {i18n._('backup.export')}
        </Button>
        <FileTrigger
          {...(fileTypes && { acceptedFileTypes: fileTypes })}
          onSelect={(files) => {
            const file = files?.[0];
            if (!file) return;
            clear();
            void choose(file);
          }}
        >
          {/* Sempre ativo: desativado enquanto lê o ficheiro, perdia o foco para o princípio da página. */}
          <Button ref={importRef} variant="secondary">
            {i18n._('backup.import')}
          </Button>
        </FileTrigger>
      </div>
      {!isUnreadable && (
        <p className="text-note text-ink-soft">
          {isEmpty
            ? i18n._('backup.nothing')
            : log?.exportedOn
              ? i18n._('backup.last', { day: formatDay(log.exportedOn) })
              : i18n._('backup.never')}
        </p>
      )}
      {/* Sempre montada, para o resultado ser anunciado. */}
      <div role="status">
        {outcome && (
          <Card>
            <ExportMessage outcome={outcome} />
          </Card>
        )}
        {(state.step === 'reading' || state.step === 'joining') && (
          <p>{i18n._('import.reading')}</p>
        )}
        {(state.step === 'rejected' || state.step === 'blocked' || state.step === 'joined') && (
          <Card>
            <ImportMessage
              state={state}
              onReplace={(choice) => {
                // A mensagem vai mudar, e o botão que tem o foco desaparece com ela.
                importRef.current?.focus();
                void replace(choice);
              }}
            />
          </Card>
        )}
      </div>
      {state.step === 'confirming' && (
        <ImportDialog
          backup={state.backup}
          onCancel={cancel}
          onConfirm={(withPreferences) => void join({ backup: state.backup, withPreferences })}
        />
      )}
    </section>
  );
}
