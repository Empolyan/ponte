import { useLingui } from '@lingui/react';
import { recapExercise, type CefrLevel, type SessionSummary } from '@ponte/core';
import { Button } from '../../components/Button.tsx';
import { Icon } from '../../components/Icon.tsx';
import { SideText } from '../../components/SideText.tsx';
import { ButtonLink } from '../../components/TextLink.tsx';
import { usePath } from '../course/path.ts';
import { usePathLabels } from '../course/usePathLabels.ts';

/** O que falhou à primeira, com a resposta certa. */
export function ToReview({ entries }: { entries: SessionSummary['toReview'] }) {
  const { i18n } = useLingui();
  return (
    <>
      <h2 className="font-strong mb-2">{i18n._('summary.toReview')}</h2>
      <ul className="border-ink border-t-2">
        {entries.map(({ exercise, result, fields, isRecovered }) => (
          <li key={exercise.id} className="border-rule @container flex gap-3 border-b py-3">
            <span className={`mt-1 ${result === 'almost' ? 'text-almost' : 'text-wrong'}`}>
              <Icon
                name={result}
                label={result === 'almost' ? i18n._('feedback.almost') : i18n._('feedback.wrong')}
              />
            </span>
            <div className="min-w-0 flex-1">
              {recapExercise(exercise, fields).map(({ text, side }, index) => (
                <SideText
                  key={index}
                  as="p"
                  size="index"
                  className="text-ink-soft"
                  text={text}
                  side={side}
                />
              ))}
              {isRecovered && <p className="text-note">{i18n._('summary.recovered')}</p>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

interface SummaryActionsProps {
  /** Sessão que acabou. */
  planId: string;
  /** Unidade a que pertence, se for de uma só. */
  unitId?: string | undefined;
  /** Nível a que pertence, se for de um só: noutro, «Unidade 1» não chegava. */
  level?: CefrLevel | undefined;
  /** Teste ou exame por passar: repetir passa a ser a ação principal. */
  isFailed: boolean;
  restartLabel: string;
  onRestart: () => void;
}

/** O que fazer depois de uma sessão: seguir, voltar ao Início ou repetir. */
export function SummaryActions({
  planId,
  unitId,
  level,
  isFailed,
  restartLabel,
  onRestart,
}: SummaryActionsProps) {
  const { i18n } = useLingui();
  const { next, current } = usePath();
  const { name, nameInUnit } = usePathLabels();
  const following = next?.id === planId ? undefined : next;
  /** `current` é a unidade do que vem a seguir. Se for outra, «Revisão» parecia a que se acabou de fazer. */
  const nameOf = (item: NonNullable<typeof following>) => {
    if (!current || current.unit.id === unitId) return name(item);
    const label = nameInUnit(item, current.ref.number);
    const isElsewhere = level !== undefined && item.kind !== 'exam' && item.level !== level;
    return isElsewhere ? `${item.level} · ${label}` : label;
  };
  const restart = (
    <Button variant={isFailed ? 'primary' : 'secondary'} onPress={onRestart}>
      {restartLabel}
    </Button>
  );
  return (
    <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      {isFailed && <div className="sm:w-64">{restart}</div>}
      {following && (
        <div className={isFailed ? 'grid' : 'grid sm:min-w-64'}>
          {/* Um teste por passar não tranca nada: pode seguir-se já para a lição nova. */}
          <ButtonLink
            to="/lesson/$lessonId"
            replace
            params={{ lessonId: following.id }}
            variant={isFailed ? 'secondary' : 'primary'}
          >
            {i18n._('summary.next', { name: nameOf(following) })}
          </ButtonLink>
        </div>
      )}
      <ButtonLink to="/" replace variant={following || isFailed ? 'secondary' : 'primary'}>
        {i18n._('notFound.back')}
      </ButtonLink>
      {!isFailed && restart}
    </div>
  );
}
