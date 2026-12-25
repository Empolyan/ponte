import { useLingui } from '@lingui/react';
import { dayOf } from '@ponte/core';
import { useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { Checkbox } from '../../components/Checkbox.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { localTimeZone } from '../progress/progressStore.ts';
import { useDayFormat } from './useDayFormat.ts';
import type { PendingImport } from './useImport.ts';

interface ImportDialogProps {
  backup: PendingImport;
  onCancel: () => void;
  /** `withPreferences`: a pessoa também quer as definições do ficheiro. */
  onConfirm: (withPreferences: boolean) => void;
}

/** Mostra o que está no ficheiro e o que vai acontecer. Só muda alguma coisa depois do sim. */
export function ImportDialog({ backup, onCancel, onConfirm }: ImportDialogProps) {
  const { i18n } = useLingui();
  const formatDay = useDayFormat();
  const [withPreferences, setWithPreferences] = useState(false);
  const { exportedAt, summary, preferences } = backup;
  const format = new Intl.NumberFormat(i18n.locale);
  const themes = {
    system: i18n._('theme.system'),
    light: i18n._('theme.light'),
    dark: i18n._('theme.dark'),
  };
  const speeds = {
    slow: i18n._('settings.speed.slow'),
    normal: i18n._('settings.speed.normal'),
    fast: i18n._('settings.speed.fast'),
  };
  const { theme, dailyGoalMinutes: goal, audioSpeed: speed } = preferences;
  const changes = [
    ...(theme ? [i18n._('import.theme', { theme: themes[theme] })] : []),
    ...(goal ? [i18n._('import.goal', { goal })] : []),
    ...(speed ? [i18n._('import.speed', { speed: speeds[speed] })] : []),
  ];
  const facts = [
    [i18n._('progress.lessons'), format.format(summary.lessons)],
    [i18n._('import.words'), format.format(summary.words)],
    [i18n._('import.lastDay'), summary.lastDay ? formatDay(summary.lastDay) : null],
  ] as const;
  return (
    <ConfirmDialog
      isOpen
      onCancel={onCancel}
      title={i18n._('import.title')}
      actions={
        <>
          <Button
            autoFocus
            onPress={() => {
              onConfirm(withPreferences);
            }}
          >
            {i18n._('import.confirm')}
          </Button>
          <Button variant="secondary" onPress={onCancel}>
            {i18n._('import.cancel')}
          </Button>
        </>
      }
    >
      <p className="text-note text-ink-soft">
        {i18n._('import.madeOn', { day: formatDay(dayOf(exportedAt, localTimeZone())) })}
      </p>
      <dl className="border-ink border-t-2">
        {facts.map(
          ([label, value]) =>
            value !== null && (
              <div
                key={label}
                className="border-rule flex flex-wrap justify-between gap-x-4 border-b py-2"
              >
                <dt>{label}</dt>
                <dd className="font-strong tabular-nums">{value}</dd>
              </div>
            ),
        )}
      </dl>
      <p>{i18n._('import.body')}</p>
      {changes.length > 0 && (
        <Checkbox
          isSelected={withPreferences}
          onChange={setWithPreferences}
          description={changes.join(' · ')}
        >
          {i18n._('import.preferences')}
        </Checkbox>
      )}
    </ConfirmDialog>
  );
}
