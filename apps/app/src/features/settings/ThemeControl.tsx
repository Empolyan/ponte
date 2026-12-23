import { useLingui } from '@lingui/react';
import { SegmentedControl } from '../../components/SegmentedControl.tsx';
import { usePreferences } from '../preferences/preferences.ts';

export function ThemeControl() {
  const { i18n } = useLingui();
  const { preferences, update } = usePreferences();
  return (
    <SegmentedControl
      label={i18n._('theme.label')}
      value={preferences.theme}
      onChange={(theme) => {
        update({ theme });
      }}
      options={[
        { id: 'system', label: i18n._('theme.system') },
        { id: 'light', label: i18n._('theme.light') },
        { id: 'dark', label: i18n._('theme.dark') },
      ]}
    />
  );
}
