import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  courseSchema,
  languageConfigSchema,
  unitSchema,
  type CourseLanguages,
  type Exercise,
  type Step,
  type Unit,
} from '@ponte/core';
import { expect, type Locator, type Page } from '@playwright/test';

const content = join(import.meta.dirname, '../../../packages/content');
const read = (file: string): unknown => JSON.parse(readFileSync(join(content, file), 'utf8'));

export const languages: CourseLanguages = {
  target: languageConfigSchema.parse(read('languages/ro.json')),
  source: 'pt-PT',
};
const course = courseSchema.parse(read('courses/ro/pt-PT/course.json'));

function readUnit(folder: string): Unit {
  const part = (name: string) => read(`courses/ro/pt-PT/${folder}/${name}.json`);
  return unitSchema.parse({
    ...(part('unit') as object),
    vocab: part('vocab'),
    grammar: part('grammar'),
    dialogues: part('dialogues'),
    exercises: part('exercises'),
    lessons: part('lessons'),
  });
}
/** O curso todo, só para procurar nele os casos mais difíceis. */
export const allUnits = course.levels.flatMap(({ level, units: folders }) =>
  folders.map((folder) => readUnit(`${level.toLowerCase()}/${folder}`)),
);
/** As primeiras unidades. Chegam para tudo, e o tempo dos testes não cresce com o curso. */
export const units = allUnits.slice(0, 4);
const exercises = new Map(
  units.flatMap((unit) => unit.exercises).map((exercise) => [exercise.id, exercise]),
);

/** Uma sessão a percorrer: lição, revisão, teste ou revisão diária. */
export interface Walk {
  id: string;
  steps: readonly Step[];
  /** Nos testes: há uma entrada antes da primeira pergunta e os erros não voltam. */
  isTest?: boolean;
  /** Botão da entrada, se não for o de um teste. */
  startLabel?: string;
  /** Exercícios gerados, que não estão no curso. */
  exercises?: ReadonlyMap<string, Exercise>;
}

/** Lições, revisão e teste de uma unidade. Os testes seguem o conteúdo, que pode ser corrigido. */
export const sequenceOf = ({ lessons, review, test }: Unit): Walk[] => [
  ...lessons,
  review,
  {
    id: test.id,
    isTest: true,
    steps: test.exercises.map((exercise): Step => ({ id: exercise, type: 'exercise', exercise })),
  },
];
/** O percurso completo no browser faz-se só na primeira unidade. */
export const sequence = units.slice(0, 1).flatMap(sequenceOf);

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
    case 'reading':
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
    case 'freeWriting':
      return write([exercise.modelAnswer.target]);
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
  lesson: Walk,
  { outcome = () => 'right', onScreen, from = 0, until = Infinity }: WalkOptions = {},
) {
  const queue = [...lesson.steps];
  if (lesson.isTest && from === 0) {
    await onScreen?.(`${lesson.id} intro`);
    await button(page, lesson.startLabel ?? 'Começar o teste').click();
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
      if (step.type === 'grammar' && onScreen) {
        await page.getByText('Ver a explicação completa').click();
        await onScreen(`${lesson.id} grammar aberta`);
      }
      await next.click();
      continue;
    }
    const exercise = lesson.exercises?.get(step.exercise) ?? exercises.get(step.exercise);
    if (!exercise) throw new Error(step.exercise);
    const isRepeat = index >= lesson.steps.length;
    const wanted = isRepeat ? 'right' : outcome(index);
    if (!isRepeat) await onScreen?.(`${exercise.id} ${exercise.type}`);
    await fill(page, exercise, wanted);
    if (exercise.type === 'freeWriting') {
      // Não há certo nem errado: compara-se com o exemplo.
      await button(page, 'Comparar').click();
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
      await onScreen?.(`${exercise.id} freeWriting: comparar`);
      await next.click();
      continue;
    }
    if (exercise.type !== 'matchPairs') await button(page, 'Verificar').click();
    const verdict = page.getByText(/^(Certo|Quase certo|Ainda não)\.$/).and(page.locator('p'));
    await expect(verdict).toBeVisible();
    const result = await verdict.textContent();
    if (wanted === 'right') expect(result, exercise.id).toBe('Certo.');
    if (!isRepeat) await onScreen?.(`${exercise.id} ${exercise.type}: ${result ?? ''}`);
    if (result === 'Ainda não.' && !lesson.isTest) queue.push(step);
    await next.click();
  }
}
