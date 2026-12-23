import { useLingui } from '@lingui/react';
import { createFileRoute } from '@tanstack/react-router';
import { useOfflineStatus, type OfflineStatus } from '../features/pwa/offlineStatus.ts';

export const Route = createFileRoute('/about')({ component: AboutScreen });

const REPOSITORY_URL = 'https://github.com/Empolyan/ponte';

function AboutScreen() {
  const { i18n } = useLingui();
  const status = useOfflineStatus();
  const offlineText: Record<OfflineStatus, string> = {
    checking: i18n._('about.offline.checking'),
    ready: i18n._('about.offline.ready'),
    failed: i18n._('about.offline.failed'),
    unsupported: i18n._('about.offline.unsupported'),
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">{i18n._('about.title')}</h1>
        <p className="text-text-muted text-lg">{i18n._('about.description')}</p>
      </header>
      <section className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{i18n._('about.offline.title')}</h2>
        <p role="status">{offlineText[status]}</p>
      </section>
      <section className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{i18n._('about.licences.title')}</h2>
        <p>{i18n._('about.licences.code')}</p>
        <p>{i18n._('about.licences.content')}</p>
      </section>
      <a
        href={REPOSITORY_URL}
        className="text-brand inline-flex min-h-11 items-center self-start font-medium underline"
      >
        {i18n._('about.source')}
      </a>
      <p className="text-text-muted text-sm">
        {i18n._('about.version', { version: __APP_VERSION__ })}
      </p>
    </div>
  );
}
