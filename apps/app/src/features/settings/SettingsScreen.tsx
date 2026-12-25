import { useLingui } from '@lingui/react';
import { BackBar } from '../../components/BackBar.tsx';
import { Page } from '../../components/Page.tsx';
import { SegmentedControl } from '../../components/SegmentedControl.tsx';
import { IconLink, TextLink } from '../../components/TextLink.tsx';
import { BackupSection } from '../backup/BackupSection.tsx';
import { DAILY_GOALS, usePreferences } from '../preferences/preferences.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';
import { canRecognise } from '../speech/recognition.ts';
import { ThemeControl } from './ThemeControl.tsx';

export function SettingsScreen() {
  const { i18n } = useLingui();
  const { preferences, update } = usePreferences();
  const later = [
    { title: i18n._('settings.language'), body: i18n._('settings.language.body') },
    { title: i18n._('settings.reminders'), body: i18n._('settings.reminders.body') },
  ];
  return (
    <>
      <BackBar back={<IconLink to="/" icon="back" aria-label={i18n._('notFound.back')} />} />
      <Page>
        <ScreenHeader title={i18n._('nav.settings')} />
        <ThemeControl />
        <SegmentedControl
          label={i18n._('settings.goal')}
          value={String(preferences.dailyGoalMinutes)}
          onChange={(id) => {
            const goal = DAILY_GOALS.find((minutes) => String(minutes) === id);
            if (goal) update({ dailyGoalMinutes: goal });
          }}
          options={DAILY_GOALS.map((minutes) => ({
            id: String(minutes),
            label: String(minutes),
          }))}
        />
        <SegmentedControl
          label={i18n._('settings.speed')}
          value={preferences.audioSpeed}
          onChange={(audioSpeed) => {
            update({ audioSpeed });
          }}
          options={[
            { id: 'slow', label: i18n._('settings.speed.slow') },
            { id: 'normal', label: i18n._('settings.speed.normal') },
            { id: 'fast', label: i18n._('settings.speed.fast') },
          ]}
        />
        {canRecognise() && (
          <div className="flex flex-col gap-2">
            <SegmentedControl
              label={i18n._('settings.speaking')}
              value={preferences.speaking}
              onChange={(speaking) => {
                update({ speaking });
              }}
              options={[
                { id: 'ask', label: i18n._('settings.speaking.ask') },
                { id: 'on', label: i18n._('settings.speaking.on') },
                { id: 'off', label: i18n._('settings.speaking.off') },
              ]}
            />
            <p className="text-note text-ink-soft">{i18n._('speaking.consent.body')}</p>
          </div>
        )}
        <BackupSection />
        <section className="mt-2">
          <h2 className="text-title font-strong mb-2">{i18n._('settings.later')}</h2>
          <ul className="border-ink border-t-2">
            {later.map(({ title, body }) => (
              <li key={title} className="border-rule border-b py-3">
                <p>{title}</p>
                <p className="text-note text-ink-soft">{body}</p>
              </li>
            ))}
          </ul>
        </section>
        <p>
          <TextLink to="/about">{i18n._('settings.about')}</TextLink>
        </p>
      </Page>
    </>
  );
}
