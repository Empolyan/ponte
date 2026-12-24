import { useLingui } from '@lingui/react';
import type { ReactNode } from 'react';
import { Button } from '../../components/Button.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { languageName } from '../../i18n/index.ts';
import type { ExportOutcome } from './useExport.ts';
import type { ImportChoice, ImportState } from './useImport.ts';

/** O que aconteceu, a negro, e o que se faz a seguir. */
function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <p className="font-strong">{title}</p>
      {children}
    </div>
  );
}

export function ExportMessage({ outcome: { status, name } }: { outcome: ExportOutcome }) {
  const { i18n } = useLingui();
  const texts: Record<ExportOutcome['status'], { title: string; body: string }> = {
    downloaded: { title: i18n._('export.done'), body: i18n._('export.downloaded', { name }) },
    shared: { title: i18n._('export.done'), body: i18n._('export.shared', { name }) },
    failed: { title: i18n._('export.failed'), body: i18n._('export.failed.body') },
    newer: { title: i18n._('export.failed'), body: i18n._('export.newer') },
    invalid: { title: i18n._('export.failed'), body: i18n._('export.invalid') },
  };
  const { title, body } = texts[status];
  return (
    <Message title={title}>
      <p className="wrap-anywhere">{body}</p>
    </Message>
  );
}

interface ImportMessageProps {
  state: Extract<ImportState, { step: 'rejected' | 'blocked' | 'joined' }>;
  onReplace: (choice: ImportChoice) => void;
}

export function ImportMessage({ state, onReplace }: ImportMessageProps) {
  const { i18n } = useLingui();
  const { code } = useCourseLanguage().target;
  const language = languageName(code, i18n.locale);

  if (state.step === 'joined') {
    return (
      <Message title={state.hasNews ? i18n._('import.joined') : i18n._('import.noNews')}>
        <p>
          {i18n._('import.total', { lessons: state.summary.lessons, words: state.summary.words })}
        </p>
      </Message>
    );
  }
  if (state.step === 'blocked') {
    const { retry, problem } = state;
    const texts = {
      failed: { title: i18n._('import.notSaved'), body: i18n._('import.notSaved.body') },
      newer: { title: i18n._('import.deviceNewer'), body: i18n._('import.deviceNewer.body') },
      invalid: { title: i18n._('import.deviceInvalid'), body: i18n._('import.deviceInvalid.body') },
    };
    return (
      <Message title={texts[problem].title}>
        <p>{texts[problem].body}</p>
        {problem === 'invalid' && (
          <div className="mt-2">
            <Button
              variant="secondary"
              onPress={() => {
                onReplace(retry);
              }}
            >
              {i18n._('import.replace')}
            </Button>
          </div>
        )}
      </Message>
    );
  }
  const texts = {
    unreadable: { title: i18n._('import.unreadable'), body: i18n._('import.unreadable.body') },
    foreign: { title: i18n._('import.foreign'), body: i18n._('import.foreign.body') },
    tooLarge: { title: i18n._('import.tooLarge'), body: i18n._('import.foreign.body') },
    invalid: { title: i18n._('import.invalid'), body: i18n._('import.invalid.body') },
    noContent: { title: i18n._('import.noContent'), body: i18n._('import.noContent.body') },
    newer: { title: i18n._('import.newer'), body: i18n._('import.newer.body') },
    otherCourse: {
      title: i18n._('import.otherCourse'),
      body: i18n._('import.otherCourse.body', { language }),
    },
  };
  return (
    <Message title={texts[state.problem].title}>
      <p>{texts[state.problem].body}</p>
    </Message>
  );
}
