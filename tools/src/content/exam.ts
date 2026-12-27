import {
  expandVariants,
  fillTemplate,
  plainText,
  type Exercise,
  type GrammarNote,
  type LevelExam,
  type Phrase,
  type Unit,
  type VocabItem,
} from '@ponte/core';

type Report = (file: string, message: string) => void;

/** O que um exame precisa de saber de cada unidade. */
export interface TaughtUnit {
  id: string;
  vocab: readonly Pick<VocabItem, 'id' | 'examples'>[];
  grammar: readonly Pick<GrammarNote, 'id' | 'examples'>[];
  dialogues: readonly { lines: readonly Pick<Phrase, 'target'>[] }[];
  exercises: Unit['exercises'];
}

export const EXAM = {
  /** Exercícios que contam para a nota. */
  graded: [25, 45],
  /** Vezes que cada unidade do nível tem de ser posta à prova. */
  perUnit: 2,
  /** Uma frase com menos palavras é uma fórmula («Bună ziua!»), e pode repetir-se. */
  minWords: 4,
  /** Parte das escolhas, no máximo, com a resposta certa na mesma posição. */
  samePosition: 0.6,
} as const;

const wordsOf = (text: string) => text.toLocaleLowerCase('und').match(/[\p{L}\p{N}]+/gu) ?? [];
const first = (answers: readonly string[]) => expandVariants(answers[0] ?? '')[0] ?? '';

/** Frases na língua-alvo que um exercício mostra ou pede. */
function phrasesOf(exercise: Exercise): string[] {
  switch (exercise.type) {
    case 'translation':
      return [exercise.direction === 'sourceToTarget' ? first(exercise.answers) : exercise.prompt];
    case 'dictation':
    case 'speaking':
      return [exercise.phrase.target];
    case 'wordBank':
      return [exercise.sentence];
    case 'listening':
      return exercise.transcript.map(({ target }) => target);
    case 'reading':
      return exercise.paragraphs.flatMap(({ target }) => target.split('\n'));
    case 'fillBlanks':
      return fillTemplate(
        exercise.template,
        exercise.blanks.map(({ answers }) => first(answers)),
      ).split('\n');
    case 'chooseForm':
      return [
        fillTemplate(exercise.template, [
          exercise.options.find(({ correct }) => correct)?.text ?? '',
        ]),
      ];
    case 'multipleChoice':
      return exercise.promptSide === 'target' ? exercise.prompt.split('\n') : [];
    default:
      return [];
  }
}

/** Regras que só um exame de nível tem. As dos exercícios verificam-se com as das unidades. */
export function checkExam(
  file: string,
  { sections }: LevelExam,
  units: readonly TaughtUnit[],
  report: Report,
) {
  const all = sections.flatMap(({ exercises }) => exercises);
  for (const { id, type } of all) {
    if (type !== 'freeWriting') continue;
    report(file, `${id}: um texto livre não tem nota, por isso não entra num exame`);
  }

  const graded = sections.flatMap(({ skill, exercises }) =>
    skill === 'speaking' ? [] : exercises,
  );
  const [min, max] = EXAM.graded;
  if (graded.length < min || graded.length > max) {
    report(file, `${graded.length} exercícios que contam; o limite é ${min}–${max}`);
  }

  const phraseKey = (text: string) => wordsOf(plainText(text)).join(' ');
  const taught = new Map<string, string>();
  for (const { id, vocab, grammar, dialogues, exercises } of units) {
    const items = new Set([...vocab, ...grammar].map((item) => item.id));
    const count = graded.filter(({ trains }) =>
      [...trains.vocab, ...trains.grammar].some((item) => items.has(item)),
    ).length;
    if (count < EXAM.perUnit) {
      report(file, `a unidade ${id} só é posta à prova ${count} vezes; o mínimo é ${EXAM.perUnit}`);
    }
    for (const phrase of [
      ...[...vocab, ...grammar].flatMap(({ examples }) => examples.map(({ target }) => target)),
      ...dialogues.flatMap(({ lines }) => lines.map(({ target }) => target)),
      ...exercises.flatMap(phrasesOf),
    ]) {
      taught.set(phraseKey(phrase), id);
    }
  }
  for (const exercise of graded) {
    for (const phrase of phrasesOf(exercise)) {
      const unit = taught.get(phraseKey(phrase));
      if (unit !== undefined && wordsOf(phrase).length >= EXAM.minWords) {
        report(file, `${exercise.id}: «${phrase}» já aparece na unidade ${unit}`);
      }
    }
  }

  const positions = graded.flatMap((exercise) =>
    exercise.type === 'multipleChoice' || exercise.type === 'chooseForm'
      ? [exercise.options.findIndex(({ correct }) => correct)]
      : exercise.type === 'listening' || exercise.type === 'reading'
        ? exercise.questions.map(({ options }) => options.findIndex(({ correct }) => correct))
        : [],
  );
  for (const position of new Set(positions)) {
    const count = positions.filter((other) => other === position).length;
    if (positions.length >= 5 && count > positions.length * EXAM.samePosition) {
      report(file, `${count} de ${positions.length} respostas certas estão na mesma posição`);
    }
  }
}
