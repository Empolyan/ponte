import { BLANK_PATTERN, type Exercise } from '../schemas/exercise.ts';
import {
  gradeWritten,
  type AnswerResult,
  type TargetLanguage,
  type WordIssue,
} from './gradeWritten.ts';

/** O que a pessoa responde em cada tipo de exercício. */
interface ResponseFields {
  multipleChoice: { option: string };
  chooseForm: { option: string };
  translation: { text: string };
  dictation: { text: string };
  /** Textos das peças, pela ordem escolhida. */
  wordBank: { pieces: readonly string[] };
  /** Um texto por lacuna ou por célula, pela ordem do exercício. */
  fillBlanks: { texts: readonly string[] };
  inflection: { texts: readonly string[] };
  /** Todas as ligações tentadas, pela ordem: conta a primeira de cada palavra. */
  matchPairs: { matches: readonly { target: string; source: string }[] };
  /** Opção escolhida em cada pergunta, por id da pergunta. */
  listening: { options: Readonly<Record<string, string>> };
  /** Hipóteses do reconhecimento de voz, da mais para a menos provável. */
  speaking: { transcripts: readonly string[] };
}

export type SupportedExerciseType = keyof ResponseFields;
export type SupportedExercise = Extract<Exercise, { type: SupportedExerciseType }>;
export type ExerciseResponse<T extends SupportedExerciseType = SupportedExerciseType> = {
  [K in T]: { type: K } & ResponseFields[K];
}[T];

export type Side = 'target' | 'source';

export interface FieldGrade {
  result: AnswerResult;
  /** O que a pessoa respondeu. Vazio se não respondeu. */
  given: string;
  /** Resposta certa mais próxima. */
  answer: string;
  /** Língua de `given` e `answer`. `null` se o conteúdo não a indicar (compreensão oral). */
  side: Side;
  /** Palavras com sinais em falta, quando `result` é `almost`. */
  words: WordIssue[];
}

export interface ExerciseGrade {
  /** O pior resultado dos campos. */
  result: AnswerResult;
  /** Um por lacuna, célula, par ou pergunta, pela ordem do exercício. Nos outros tipos, só um. */
  fields: FieldGrade[];
}

export interface CourseLanguages {
  target: TargetLanguage;
  /** Código da língua de origem. Ex.: `pt-PT`. */
  source: string;
}

/** Leitura com perguntas e escrita livre são do B1 e ainda não têm avaliação. */
const SUPPORTED: Record<SupportedExerciseType, true> = {
  multipleChoice: true,
  chooseForm: true,
  translation: true,
  dictation: true,
  wordBank: true,
  fillBlanks: true,
  inflection: true,
  matchPairs: true,
  listening: true,
  speaking: true,
};

export const isSupportedExercise = (exercise: Exercise): exercise is SupportedExercise =>
  exercise.type in SUPPORTED;

/** Avalia uma resposta. O `type` da resposta tem de ser o do exercício. */
export function gradeExercise(
  exercise: SupportedExercise,
  response: ExerciseResponse,
  { target, source }: CourseLanguages,
): ExerciseGrade {
  const inTarget = (given: string, answers: readonly string[]): FieldGrade => ({
    ...gradeWritten(given, answers, { target }),
    given,
    side: 'target',
  });

  switch (exercise.type) {
    case 'multipleChoice': {
      const { option } = responseTo(exercise.type, response);
      return overall([gradeChoice(exercise.options, option, exercise.optionsSide)]);
    }
    case 'chooseForm': {
      const { option } = responseTo(exercise.type, response);
      return overall([gradeChoice(exercise.options, option, 'target')]);
    }
    case 'listening': {
      const { options } = responseTo(exercise.type, response);
      return overall(
        exercise.questions.map((question) =>
          gradeChoice(question.options, options[question.id], question.optionsSide),
        ),
      );
    }
    case 'translation': {
      const { text } = responseTo(exercise.type, response);
      if (exercise.direction === 'sourceToTarget') {
        return overall([inTarget(text, exercise.answers)]);
      }
      const grade = gradeWritten(text, exercise.answers, { source, names: target });
      return overall([{ ...grade, given: text, side: 'source' }]);
    }
    case 'dictation': {
      const { text } = responseTo(exercise.type, response);
      return overall([inTarget(text, [exercise.phrase.target, ...exercise.alternatives])]);
    }
    case 'wordBank': {
      const { pieces } = responseTo(exercise.type, response);
      const field = inTarget(joinPieces(pieces), [
        exercise.sentence,
        ...exercise.answers.slice(1).map(joinPieces),
      ]);
      // As peças já vêm escritas: uma sem o sinal certo é uma escolha errada.
      const result = field.result === 'correct' ? 'correct' : 'wrong';
      return overall([{ ...field, result, answer: exercise.sentence, words: [] }]);
    }
    case 'fillBlanks': {
      const { texts } = responseTo(exercise.type, response);
      return overall(exercise.blanks.map(({ answers }, i) => inTarget(texts[i] ?? '', answers)));
    }
    case 'inflection': {
      const { texts } = responseTo(exercise.type, response);
      return overall(exercise.cells.map(({ answers }, i) => inTarget(texts[i] ?? '', answers)));
    }
    case 'matchPairs': {
      const { matches } = responseTo(exercise.type, response);
      return overall(
        exercise.pairs.map((pair) => {
          const given = matches.find((match) => match.target === pair.target)?.source ?? '';
          const result = given === pair.source ? 'correct' : 'wrong';
          return { result, given, answer: pair.source, side: 'source', words: [] };
        }),
      );
    }
    case 'speaking': {
      const { transcripts } = responseTo(exercise.type, response);
      const answers = [exercise.phrase.target, ...exercise.alternatives];
      const heard = (transcripts.length > 0 ? transcripts : ['']).map((given): FieldGrade => ({
        ...gradeWritten(given, answers, { target, isSpoken: true }),
        given,
        side: 'target',
      }));
      const best = BEST_FIRST.map((result) => heard.find((field) => field.result === result));
      return overall(best.filter((field) => field !== undefined).slice(0, 1));
    }
  }
}

const BEST_FIRST: readonly AnswerResult[] = ['correct', 'almost', 'wrong'];

const overall = (fields: FieldGrade[]): ExerciseGrade => ({
  result: BEST_FIRST.findLast((result) => fields.some((f) => f.result === result)) ?? 'wrong',
  fields,
});

function responseTo<T extends SupportedExerciseType>(type: T, response: ExerciseResponse) {
  const isExpected = (value: ExerciseResponse): value is Extract<ExerciseResponse, { type: T }> =>
    value.type === type;
  if (isExpected(response)) return response;
  throw new TypeError(`resposta do tipo "${response.type}" a um exercício "${type}"`);
}

function gradeChoice(
  options: readonly { id: string; text: string; correct: boolean }[],
  chosenId: string | undefined,
  side: Side,
): FieldGrade {
  const chosen = options.find(({ id }) => id === chosenId);
  const given = chosen?.text ?? '';
  if (chosen?.correct) return { result: 'correct', given, answer: given, side, words: [] };
  const answer = options.find(({ correct }) => correct)?.text ?? '';
  return { result: 'wrong', given, answer, side, words: [] };
}

/** Junta as peças do banco numa frase, sem espaço antes da pontuação nem à volta de um hífen solto. */
export const joinPieces = (pieces: readonly string[]) =>
  pieces
    .join(' ')
    .replace(/ (?=[.,!?;:…])/g, '')
    .replace(/ (?=-\p{L})|(?<=\p{L}-) /gu, '');

/** Põe os textos nas lacunas `{1}`, `{2}`… As que não têm texto ficam como estão. */
export const fillTemplate = (template: string, texts: readonly string[]) =>
  template.replace(BLANK_PATTERN, (blank, number: string) => texts[Number(number) - 1] ?? blank);

export interface RecapLine {
  text: string;
  side: Side;
}

/**
 * O essencial de um exercício, com a resposta certa: para o resumo e a lista «Para rever». Com o
 * resultado de cada campo, dos pares mostra só os que falharam.
 */
export function recapExercise(
  exercise: SupportedExercise,
  results: readonly AnswerResult[] = [],
): RecapLine[] {
  const both = (target: string, source: string): RecapLine[] => [
    { text: target, side: 'target' },
    { text: source, side: 'source' },
  ];
  const right = (options: readonly { text: string; correct: boolean }[]) =>
    options.find(({ correct }) => correct)?.text ?? '';
  const first = (fields: readonly { answers: readonly string[] }[]) =>
    fields.map(({ answers }) => answers[0] ?? '');
  const phrases = (list: readonly { target: string; source: string }[], separator: string) =>
    both(
      list.map(({ target }) => target).join(separator),
      list.map(({ source }) => source).join(separator),
    );

  switch (exercise.type) {
    case 'multipleChoice':
      return [
        { text: exercise.prompt, side: exercise.promptSide },
        { text: right(exercise.options), side: exercise.optionsSide },
      ];
    case 'chooseForm':
      return both(fillTemplate(exercise.template, [right(exercise.options)]), exercise.translation);
    case 'translation': {
      const answer = exercise.answers[0] ?? '';
      return exercise.direction === 'sourceToTarget'
        ? both(answer, exercise.prompt)
        : both(exercise.prompt, answer);
    }
    case 'wordBank':
      return both(exercise.sentence, exercise.prompt);
    case 'fillBlanks':
      return both(fillTemplate(exercise.template, first(exercise.blanks)), exercise.translation);
    case 'inflection':
      return both(first(exercise.cells).join(', '), exercise.instruction);
    case 'dictation':
    case 'speaking':
      return phrases([exercise.phrase], '');
    case 'listening':
      return phrases(exercise.transcript, ' ');
    case 'matchPairs': {
      const missed = exercise.pairs.filter((_pair, i) => (results[i] ?? 'correct') !== 'correct');
      return phrases(missed.length > 0 ? missed : exercise.pairs, ', ');
    }
  }
}
