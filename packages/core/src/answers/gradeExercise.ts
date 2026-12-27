import { BLANK_PATTERN, type Exercise, type ExerciseType } from '../schemas/exercise.ts';
import { findDifferences, type WordDifference } from './differences.ts';
import {
  gradeWritten,
  type AnswerResult,
  type TargetLanguage,
  type WordIssue,
  type WritingLanguage,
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
  reading: { options: Readonly<Record<string, string>> };
  freeWriting: { text: string };
  /** Hipóteses do reconhecimento de voz, da mais para a menos provável. */
  speaking: { transcripts: readonly string[] };
}

export type ExerciseResponse<T extends ExerciseType = ExerciseType> = {
  [K in T]: { type: K } & ResponseFields[K];
}[T];

export type Side = 'target' | 'source';

export interface FieldGrade {
  result: AnswerResult;
  /** O que a pessoa respondeu. Vazio se não respondeu. */
  given: string;
  /** Resposta certa mais próxima. */
  answer: string;
  /** Língua de `given` e `answer`. */
  side: Side;
  /** Palavras com sinais em falta, quando `result` é `almost`. */
  words: WordIssue[];
  /** Onde está o erro, quando se escreveu, ouviu ou juntou uma frase e `result` é `wrong`. */
  differences: WordDifference[];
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

/** Avalia uma resposta. O `type` da resposta tem de ser o do exercício. */
export function gradeExercise(
  exercise: Exercise,
  response: ExerciseResponse,
  { target, source }: CourseLanguages,
): ExerciseGrade {
  const write = (
    given: string,
    answers: readonly string[],
    language: WritingLanguage = { target },
  ): FieldGrade => {
    const grade = gradeWritten(given, answers, language);
    return {
      ...grade,
      given,
      side: 'target' in language ? 'target' : 'source',
      differences:
        grade.result === 'wrong' ? findDifferences(given, grade.answer, answers, language) : [],
    };
  };

  switch (exercise.type) {
    case 'multipleChoice': {
      const { option } = responseTo(exercise.type, response);
      return overall([gradeChoice(exercise.options, option, exercise.optionsSide)]);
    }
    case 'chooseForm': {
      const { option } = responseTo(exercise.type, response);
      return overall([gradeChoice(exercise.options, option, 'target')]);
    }
    case 'listening':
    case 'reading': {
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
        return overall([write(text, exercise.answers)]);
      }
      return overall([write(text, exercise.answers, { source, names: target })]);
    }
    case 'dictation': {
      const { text } = responseTo(exercise.type, response);
      return overall([write(text, [exercise.phrase.target, ...exercise.alternatives])]);
    }
    case 'wordBank': {
      const { pieces } = responseTo(exercise.type, response);
      const { sentence } = exercise;
      const answers = [sentence, ...exercise.answers.slice(1).map(joinPieces)];
      const given = joinPieces(pieces);
      // As peças já vêm escritas: uma sem o sinal certo é uma escolha errada.
      const language = { target: { ...target, diacriticFolding: {} } };
      const { result } = gradeWritten(given, answers, language);
      const isWrong = result !== 'correct';
      return overall([
        {
          result: isWrong ? 'wrong' : 'correct',
          given,
          answer: sentence,
          side: 'target',
          words: [],
          differences: isWrong ? findDifferences(given, sentence, answers, language) : [],
        },
      ]);
    }
    case 'fillBlanks': {
      const { texts } = responseTo(exercise.type, response);
      return overall(exercise.blanks.map(({ answers }, i) => write(texts[i] ?? '', answers)));
    }
    case 'inflection': {
      const { texts } = responseTo(exercise.type, response);
      return overall(
        exercise.cells.map(({ answers, label, labelSide }, i) => {
          const given = texts[i] ?? '';
          const form = labelSide === 'target' ? withoutLabel(given, label) : given;
          return { ...write(form, answers), given };
        }),
      );
    }
    case 'matchPairs': {
      const { matches } = responseTo(exercise.type, response);
      return overall(
        exercise.pairs.map((pair) => {
          const given = matches.find((match) => match.target === pair.target)?.source ?? '';
          const result = given === pair.source ? 'correct' : 'wrong';
          return { result, given, answer: pair.source, side: 'source', words: [], differences: [] };
        }),
      );
    }
    // Ninguém a corrige: a pessoa compara o que escreveu com a resposta-modelo (ADR-028).
    case 'freeWriting': {
      const { text } = responseTo(exercise.type, response);
      const answer = exercise.modelAnswer.target;
      return overall([
        { result: 'correct', given: text, answer, side: 'target', words: [], differences: [] },
      ]);
    }
    case 'speaking': {
      const { transcripts } = responseTo(exercise.type, response);
      const answers = [exercise.phrase.target, ...exercise.alternatives];
      const heard = (transcripts.length > 0 ? transcripts : ['']).map((given) =>
        write(given, answers, { target, isSpoken: true }),
      );
      const best = BEST_FIRST.map((result) => heard.find((field) => field.result === result));
      return overall(best.filter((field) => field !== undefined).slice(0, 1));
    }
  }
}

/** «eu am lucrat» numa linha que já diz «eu»: escrever também a pessoa não é um erro. */
function withoutLabel(given: string, label: string): string {
  const words = given.trim().split(/\s+/);
  const own = label.split(/\s+/);
  const isRepeated =
    words.length > own.length &&
    own.every((word, i) => word.toLowerCase() === words[i]?.toLowerCase());
  return isRepeated ? words.slice(own.length).join(' ') : given;
}

const BEST_FIRST: readonly AnswerResult[] = ['correct', 'almost', 'wrong'];

const overall = (fields: FieldGrade[]): ExerciseGrade => ({
  result: BEST_FIRST.findLast((result) => fields.some((f) => f.result === result)) ?? 'wrong',
  fields,
});

function responseTo<T extends ExerciseType>(type: T, response: ExerciseResponse) {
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
  const none = { words: [], differences: [] };
  if (chosen?.correct) return { result: 'correct', given, answer: given, side, ...none };
  const answer = options.find(({ correct }) => correct)?.text ?? '';
  return { result: 'wrong', given, answer, side, ...none };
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

/** Palavras de um texto escrito pela pessoa: `n-am` é uma, e um número também. */
export const countWords = (text: string) =>
  text.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0;

/** O que se ouve num campo de um quadro. «110 lei» não se lê: a resposta já o diz por extenso. */
export const spokenCell = (
  { label, labelSide }: { label: string; labelSide: Side },
  answer: string,
) => (labelSide === 'target' && !/\d/.test(label) ? `${label} ${answer}` : answer);

export interface RecapLine {
  text: string;
  side: Side;
}

/**
 * O essencial de um exercício, com a resposta certa: para o resumo e a lista «Para rever». Com o
 * resultado de cada campo, dos pares e das perguntas mostra só os que falharam.
 */
export function recapExercise(
  exercise: Exercise,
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
    case 'freeWriting':
      return both(exercise.modelAnswer.target, exercise.prompt);
    case 'listening':
    case 'reading': {
      const { questions } = exercise;
      const text = exercise.type === 'reading' ? exercise.paragraphs : exercise.transcript;
      const missed = questions.filter((_question, i) => (results[i] ?? 'correct') !== 'correct');
      return [
        ...(missed.length > 0 ? missed : questions).flatMap(
          ({ question, options, optionsSide }): RecapLine[] => [
            { text: question, side: 'source' },
            { text: right(options), side: optionsSide },
          ],
        ),
        { text: text.map(({ target }) => target).join(' '), side: 'target' },
      ];
    }
    case 'matchPairs': {
      const missed = exercise.pairs.filter((_pair, i) => (results[i] ?? 'correct') !== 'correct');
      return phrases(missed.length > 0 ? missed : exercise.pairs, ', ');
    }
  }
}
