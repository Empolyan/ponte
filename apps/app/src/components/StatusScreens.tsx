import { useLingui } from '@lingui/react';
import { Link, type ErrorComponentProps } from '@tanstack/react-router';
import { Button } from './Button.tsx';

export function NotFoundScreen() {
  const { i18n } = useLingui();
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold">{i18n._('notFound.title')}</h1>
      <Link to="/" className="text-brand inline-flex min-h-11 items-center font-medium underline">
        {i18n._('notFound.back')}
      </Link>
    </div>
  );
}

export function ErrorScreen({ reset }: ErrorComponentProps) {
  const { i18n } = useLingui();
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <h1 className="text-3xl font-semibold">{i18n._('error.title')}</h1>
      <p className="text-text-muted">{i18n._('error.body')}</p>
      <Button onPress={reset}>{i18n._('error.retry')}</Button>
    </div>
  );
}
