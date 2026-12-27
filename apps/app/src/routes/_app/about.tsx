import { useLingui } from '@lingui/react';
import { createFileRoute } from '@tanstack/react-router';
import { BackBar } from '../../components/BackBar.tsx';
import { Page } from '../../components/Page.tsx';
import { ExternalLink, IconLink } from '../../components/TextLink.tsx';
import { useOfflineStatus, type OfflineStatus } from '../../features/pwa/offlineStatus.ts';
import { ScreenHeader } from '../../features/shell/ScreenHeader.tsx';
import { useKeptSounds } from '../../features/speech/soundFiles.ts';

export const Route = createFileRoute('/_app/about')({ component: AboutScreen });

const REPOSITORY_URL = 'https://github.com/Empolyan/ponte';
const HOST_PRIVACY_URL =
  'https://docs.github.com/pt/site-policy/privacy-policies/github-general-privacy-statement';
const VOICE_URL = 'https://huggingface.co/rhasspy/piper-voices/tree/main/ro/ro_RO/mihai/medium';

function AboutScreen() {
  const { i18n } = useLingui();
  const status = useOfflineStatus();
  const sounds = useKeptSounds();
  const offlineText: Record<OfflineStatus, string> = {
    checking: i18n._('about.offline.checking'),
    ready: i18n._('about.offline.ready'),
    failed: i18n._('about.offline.failed'),
    unsupported: i18n._('about.offline.unsupported'),
  };

  return (
    <>
      <BackBar back={<IconLink to="/settings" icon="back" aria-label={i18n._('about.back')} />} />
      <Page>
        <ScreenHeader title={i18n._('about.title')} />
        <p>{i18n._('about.description')}</p>
        <section className="flex flex-col gap-1">
          <h2 className="text-title font-strong">{i18n._('about.offline.title')}</h2>
          <p role="status">{offlineText[status]}</p>
          {sounds && (
            <p>
              {sounds.kept < sounds.total
                ? i18n._('about.sounds.keeping', { kept: sounds.kept, total: sounds.total })
                : i18n._('about.sounds.kept')}
            </p>
          )}
        </section>
        <section className="flex flex-col gap-2">
          <h2 className="text-title font-strong">{i18n._('about.privacy.title')}</h2>
          <p>{i18n._('about.privacy.device')}</p>
          <p>{i18n._('about.privacy.voice')}</p>
          <p>{i18n._('about.privacy.report')}</p>
          <p>{i18n._('about.privacy.host')}</p>
          <p>
            <ExternalLink href={HOST_PRIVACY_URL}>{i18n._('about.privacy.hostLink')}</ExternalLink>
          </p>
        </section>
        <section className="flex flex-col gap-1">
          <h2 className="text-title font-strong">{i18n._('about.licences.title')}</h2>
          <p>{i18n._('about.licences.code')}</p>
          <p>{i18n._('about.licences.content')}</p>
          <p>
            {i18n._('about.licences.voice')}{' '}
            <ExternalLink href={VOICE_URL}>{i18n._('about.licences.voiceLink')}</ExternalLink>
          </p>
        </section>
        <p>
          <ExternalLink href={REPOSITORY_URL}>{i18n._('about.source')}</ExternalLink>
        </p>
        <p className="text-ink-soft text-note">
          {i18n._('about.version', { version: __APP_VERSION__ })}
        </p>
      </Page>
    </>
  );
}
