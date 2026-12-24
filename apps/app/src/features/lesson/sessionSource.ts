import type { SessionPlan, Unit } from '@ponte/core';

/** De onde vêm os exercícios de uma sessão. Uma lição tem sempre o mesmo plano; uma revisão, não. */
export interface SessionSource {
  /** Id com que a sessão fica guardada. */
  id: string;
  /** Unidade da lição, da revisão ou do teste. `null` na revisão diária, que junta várias. */
  unit: Unit | null;
  /** Plano da sessão guardada, para a retomar. `null` se já não der. */
  restore: (saved: unknown) => SessionPlan | null;
  /** Plano para começar uma nova. `null` se não houver nada para fazer. */
  prepare: () => SessionPlan | null;
}
