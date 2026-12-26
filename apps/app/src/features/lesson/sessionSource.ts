import type { CefrLevel, SessionPlan, Unit } from '@ponte/core';
import type { OpenUnit } from '../course/content.ts';

/** O que os ecrãs do exame precisam de saber além do plano. */
export interface ExamSource {
  level: CefrLevel;
  /** Duração estimada. Não é um limite. */
  minutes: number;
  /** Todas as unidades do nível. */
  units: readonly OpenUnit[];
}

/** De onde vêm os exercícios de uma sessão. Uma lição tem sempre o mesmo plano; uma revisão, não. */
export interface SessionSource {
  /** Id com que a sessão fica guardada. */
  id: string;
  /** Unidade da lição, da revisão ou do teste. `null` na revisão diária e no exame, que juntam várias. */
  unit: Unit | null;
  /** Só no exame de nível. */
  exam?: ExamSource;
  /** Plano da sessão guardada, para a retomar. `null` se já não der. */
  restore: (saved: unknown) => SessionPlan | null;
  /** Plano para começar uma nova. `null` se não houver nada para fazer. */
  prepare: () => SessionPlan | null;
}
