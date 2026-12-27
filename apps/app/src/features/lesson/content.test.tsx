import { currentStep, planSession, startSession, unitSequence } from '@ponte/core';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { courseQuery, refsOfForms, unitQuery } from '../course/content.ts';
import { createAppRouter } from '../../router.ts';
import { createMemoryStorage } from '../../storage/memoryStorage.ts';
import { renderSteps } from '../../test/renderSteps.tsx';
import { languages } from '../../test/unit.ts';

// Anota os textos que algum botão de ouvir pediu e que não têm som gravado.
const silent = vi.hoisted(() => new Set<string>());
vi.mock('../speech/recordings.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('../speech/recordings.ts')>();
  const recordingOf = (text: string) => {
    const file = original.recordingOf(text);
    if (!file) silent.add(text);
    return file;
  };
  return { ...original, recordingOf };
});

const { queryClient } = createAppRouter({
  basepath: '/',
  storage: createMemoryStorage(),
}).options.context;
const { refs } = await queryClient.query(courseQuery);

/**
 * O percurso completo, no browser, faz-se só numa unidade. Nas outras, basta mostrar cada passo: um
 * tipo sem componente, um id sem tradução ou um texto que rebente aparecem aqui.
 */
// Mostra uma unidade inteira duas vezes: num computador ocupado demora.
describe('todos os passos do curso se mostram', { timeout: 120_000 }, () => {
  it.each(refs)('$id', async (ref) => {
    const unit = await queryClient.query(unitQuery(ref));
    await Promise.all(
      refsOfForms(refs, unit.newForms).map((old) => queryClient.query(unitQuery(old))),
    );
    for (const id of unitSequence(unit)) {
      const plan = planSession(unit, id, languages);
      if (!plan) throw new Error(id);
      const session = startSession(plan, { now: 0, seed: 1 });
      const steps = plan.steps.map((_, position) => currentStep({ ...session, position }, plan));
      const { unmount } = renderSteps(steps, unit, queryClient);
      const shown = screen.getAllByTestId('step');
      expect(shown).toHaveLength(steps.length);
      for (const [i, step] of shown.entries()) {
        const name = plan.steps[i]?.id;
        expect(step.querySelectorAll('h1'), name).toHaveLength(1);
        // A marcação do conteúdo nunca chega ao ecrã.
        expect(step.textContent, name).not.toMatch(/\[\[|\]\]|\*\*|\{\d+\}/);
      }
      unmount();
      renderSteps(steps, unit, queryClient, { isAnswered: true }).unmount();
    }
    expect([...silent], 'sem som gravado: corre `pnpm audio`').toEqual([]);
  });
});
