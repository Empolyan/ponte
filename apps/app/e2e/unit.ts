import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Exercise, Lesson, Step, Unit } from '@ponte/core';
import { expect, type Locator, type Page } from '@playwright/test';

const folder = join(import.meta.dirname, '../../../packages/content/courses/ro/pt-PT/a1/unit-01');
const read = (file: string): unknown => JSON.parse(readFileSync(join(folder, file), 'utf8'));

const unit = read('unit.json') as Pick<Unit, 'review' | 'test'>;
const exercises = new Map((read('exercises.json') as Exercise[]).map((entry) => [entry.id, entry]));

/** Lições, revisão e teste, com os passos. Os testes seguem o conteúdo, que pode ser corrigido. */
export const sequence: Pick<Lesson, 'id' | 'steps'>[] = [
  ...(read('lessons.json') as Lesson[]),
  unit.review,
  {
    id: unit.test.id,
    steps: unit.test.exercises.map((exercise): Step => ({
      id: exercise,
      type: 'exercise',
      exercise,
    })),
  },
];

/** Voz e reconhecimento de voz a fingir: os browsers de teste não os têm. */
export const fakeVoice = (page: Page) =>
  page.addInitScript(() => {
    const voices = [{ lang: 'ro-RO', localService: true, voiceURI: 'ro' }];
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => voices,
      cancel: () => undefined,
      speak: (utterance: { onend?: () => void }) => setTimeout(() => utterance.onend?.(), 20),
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synth });
    class Recognition {
      onresult?: (event: unknown) => void;
      onend?: () => void;
      start() {
        setTimeout(() => {
          const transcript = document.querySelector('main p[lang="ro"]')?.textContent ?? '';
          this.onresult?.({ results: [[{ transcript }]] });
          this.onend?.();
        }, 20);
      }
      abort() {
        this.onend?.();
      }
    }
    Object.assign(window, {
      SpeechSynthesisUtterance: class {
        lang = '';
      },
      SpeechRecognition: Recognition,
      webkitSpeechRecognition: Recognition,
    });
  });

export type Outcome = 'right' | 'almost' | 'wrong';

const withoutSigns = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '');
const written = (answer: string, outcome: Outcome) =>
  outcome === 'right' ? answer : outcome === 'almost' ? withoutSigns(answer) : `${answer} xx`;

const button = (scope: Page | Locator, name: string) =>
  scope.getByRole('button', { name, exact: true });

/** Preenche o exercício que está no ecrã. */
async function fill(page: Page, exercise: Exercise, outcome: Outcome) {
  const choose = async (
    group: Page | Locator,
    options: readonly { text: string; correct: boolean }[],
  ) => {
    const option = options.find(({ correct }) => correct === (outcome !== 'wrong'));
    await group.getByRole('radio', { name: option?.text ?? '', exact: true }).press('Space');
  };
  const write = async (answers: readonly string[]) => {
    for (const [index, answer] of answers.entries()) {
      await page.getByRole('textbox').nth(index).fill(written(answer, outcome));
    }
  };
  switch (exercise.type) {
    case 'multipleChoice':
    case 'chooseForm':
      return choose(page, exercise.options);
    case 'listening':
      for (const [index, { options }] of exercise.questions.entries()) {
        await choose(page.getByRole('radiogroup').nth(index), options);
      }
      return;
    case 'translation':
      return write([exercise.answers[0] ?? '']);
    case 'dictation':
      await button(page, 'Ouvir').click();
      return write([exercise.phrase.target]);
    case 'fillBlanks':
      return write(exercise.blanks.map(({ answers }) => answers[0] ?? ''));
    case 'inflection':
      return write(exercise.cells.map(({ answers }) => answers[0] ?? ''));
    case 'wordBank': {
      const bank = page.getByRole('group', { name: 'Palavras disponíveis' });
      const used = new Map<string, number>();
      const answer = exercise.answers[0] ?? [];
      for (const piece of outcome === 'wrong' ? answer.slice(1) : answer) {
        const position = used.get(piece) ?? 0;
        used.set(piece, position + 1);
        await button(bank, piece).nth(position).click();
      }
      return;
    }
    case 'matchPairs': {
      const columns = page.getByRole('main').getByRole('list');
      const match = async (target = '', source = '') => {
        await button(columns.nth(0), target).click();
        await button(columns.nth(1), source).click();
      };
      if (outcome === 'wrong') {
        await match(exercise.pairs[0]?.target, exercise.pairs[1]?.source);
      }
      for (const { target, source } of exercise.pairs) await match(target, source);
      return;
    }
    case 'speaking': {
      const accept = button(page, 'Aceito e quero falar');
      if (await accept.isVisible()) await accept.click();
      return button(page, 'Falar').click();
    }
    case 'reading':
    case 'freeWriting':
      throw new Error(`Exercise not supported: ${exercise.type}`);
  }
}

interface WalkOptions {
  /** Resultado pretendido do exercício número `index`. Nas repetições acerta-se sempre. */
  outcome?: (index: number) => Outcome;
  /** Chamado em cada estado do ecrã. */
  onScreen?: (name: string) => Promise<void>;
  /** Passos já feitos numa sessão retomada. */
  from?: number;
  /** Para antes de chegar ao fim. */
  until?: number;
}

/** Faz uma lição aberta, do primeiro ao último passo, com as repetições. */
export async function walkLesson(
  page: Page,
  lesson: Pick<Lesson, 'id' | 'steps'>,
  { outcome = () => 'right', onScreen, from = 0, until = Infinity }: WalkOptions = {},
) {
  const queue = [...lesson.steps];
  if (lesson.id === unit.test.id && from === 0) {
    await onScreen?.(`${lesson.id} intro`);
    await button(page, 'Começar o teste').click();
  }
  for (let index = from; index < Math.min(queue.length, until); index++) {
    const step = queue[index];
    if (!step) break;
    const next = button(page, 'Continuar');
    // As repetições vêm à parte e não aumentam a conta.
    await expect(page.getByRole('progressbar')).toHaveAttribute(
      'aria-valuetext',
      index < lesson.steps.length ? `${index} de ${lesson.steps.length}` : 'A rever o que falhou',
    );
    if (step.type !== 'exercise') {
      await onScreen?.(`${lesson.id} ${step.type}`);
      await next.click();
      continue;
    }
    const exercise = exercises.get(step.exercise);
    if (!exercise) throw new Error(step.exercise);
    const isRepeat = index >= lesson.steps.length;
    const wanted = isRepeat ? 'right' : outcome(index);
    if (!isRepeat) await onScreen?.(`${exercise.id} ${exercise.type}`);
    await fill(page, exercise, wanted);
    if (exercise.type !== 'matchPairs') await button(page, 'Verificar').click();
    const verdict = page.getByText(/^(Certo|Quase certo|Ainda não)\.$/).and(page.locator('p'));
    await expect(verdict).toBeVisible();
    const result = await verdict.textContent();
    if (wanted === 'right') expect(result, exercise.id).toBe('Certo.');
    if (!isRepeat) await onScreen?.(`${exercise.id} ${exercise.type}: ${result ?? ''}`);
    if (result === 'Ainda não.' && lesson.id !== unit.test.id) queue.push(step);
    await next.click();
  }
}
