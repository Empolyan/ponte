import { useLingui } from '@lingui/react';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { Button } from './Button.tsx';
import { TextLink } from './TextLink.tsx';

export function NotFoundScreen() {
  const { i18n } = useLingui();
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-heading font-strong">{i18n._('notFound.title')}</h1>
      <TextLink to="/">{i18n._('notFound.back')}</TextLink>
    </div>
  );
}

export function ErrorScreen({ reset }: ErrorComponentProps) {
  const { i18n } = useLingui();
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <h1 className="text-heading font-strong">{i18n._('error.title')}</h1>
      <p className="text-ink-soft">{i18n._('error.body')}</p>
      <Button variant="secondary" onPress={reset}>
        {i18n._('error.retry')}
      </Button>
    </div>
  );
}
