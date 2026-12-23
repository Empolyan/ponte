import { useLingui } from '@lingui/react';
import { Button } from '../../components/Button.tsx';
import { ExternalLink } from '../../components/TextLink.tsx';
import { reportUrl } from './reportUrl.ts';

interface StepActionsProps {
  id: string;
  /** Texto do exercício, sem a resposta da pessoa. */
  text: string;
  onContinue: () => void;
}

export function StepActions({ id, text, onContinue }: StepActionsProps) {
  const { i18n } = useLingui();
  return (
    <>
      <Button autoFocus onPress={onContinue}>
        {i18n._('action.continue')}
      </Button>
      <span className="text-note">
        {/* Noutro separador, para não perder a lição. */}
        <ExternalLink
          target="_blank"
          rel="noreferrer"
          href={reportUrl({ id, title: i18n._('report.title', { id }), text })}
        >
          {i18n._('action.report')}
        </ExternalLink>
      </span>
    </>
  );
}
