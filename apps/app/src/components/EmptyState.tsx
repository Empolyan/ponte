import { useLingui } from '@lingui/react';
import { usePath } from '../features/course/path.ts';
import { ButtonLink } from './TextLink.tsx';

/** Ecrã ainda sem nada, no primeiro dia: diz o que vai aparecer e leva à próxima lição. */
export function EmptyState({ text }: { text: string }) {
  const { i18n } = useLingui();
  const { next } = usePath();
  return (
    <div className="flex flex-col gap-5">
      <p className="text-title text-pretty">{text}</p>
      {next && (
        <div className="sm:w-64">
          <ButtonLink to="/lesson/$lessonId" params={{ lessonId: next.id }}>
            {next.isStarted ? i18n._('action.resume') : i18n._('empty.start')}
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
