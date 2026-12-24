import { useLingui } from '@lingui/react';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useScreenTitle } from '../features/shell/screenTitle.ts';
import { Button } from './Button.tsx';
import { Page } from './Page.tsx';
import { TextLink } from './TextLink.tsx';

export function NotFoundScreen() {
  const { i18n } = useLingui();
  const title = i18n._('notFound.title');
  useScreenTitle(title);
  return (
    <Page>
      <h1 className="text-heading font-strong">{title}</h1>
      <p>
        <TextLink to="/">{i18n._('notFound.back')}</TextLink>
      </p>
    </Page>
  );
}

export function ErrorScreen({ reset }: ErrorComponentProps) {
  const { i18n } = useLingui();
  const title = i18n._('error.title');
  useScreenTitle(title);
  return (
    <Page>
      <div role="alert" className="flex flex-col items-start gap-4">
        <h1 className="text-heading font-strong">{title}</h1>
        <p className="text-ink-soft">{i18n._('error.body')}</p>
        <Button variant="secondary" onPress={reset}>
          {i18n._('error.retry')}
        </Button>
      </div>
    </Page>
  );
}
