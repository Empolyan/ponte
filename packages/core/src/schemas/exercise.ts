import { z } from 'zod';
import { hasVariants, isValidPattern } from '../answers/variants.ts';
import { idSchema, phraseSchema, richTextSchema, textSchema } from './common.ts';

/** Marca de lacuna em `template`: `{1}`, `{2}`… pela ordem de `blanks`. */
export const BLANK_PATTERN = /\{(\d+)\}/g;

const hasUniqueValues = (values: readonly string[]) => new Set(values).size === values.length;

/** Resposta aceite. Pode juntar variantes, como em `(Eu )chamo-me Rita.`: ver `expandVariants`. */
const acceptedSchema = textSchema.refine(
  isValidPattern,
  'variantes mal escritas: ( ) à volta do que é opcional, | para escolher, sem grupos dentro de grupos',
);

const answersSchema = z
  .array(acceptedSchema)
  .min(1, 'falta pelo menos uma resposta correta')
  .refine(hasUniqueValues, 'respostas repetidas')
  .refine(
    ([first = '']) => !hasVariants(first),
    'a primeira resposta é a que se mostra: escreve-a sem variantes',
  );

const optionsSchema = z
  .array(z.strictObject({ id: idSchema, text: textSchema, correct: z.boolean() }))
  .min(2)
  .max(6)
  .refine((options) => options.some((option) => option.correct), 'nenhuma opção está correta')
  .refine((options) => options.some((option) => !option.correct), 'nenhuma opção está errada')
  .refine(
    (options) => hasUniqueValues(options.map((option) => option.id)),
    'ids de opção repetidos',
  )
  .refine((options) => hasUniqueValues(options.map((option) => option.text)), 'opções repetidas');

/** Indica se um texto está na língua-alvo ou na língua de origem. */
const sideSchema = z.enum(['target', 'source']);

const questionSchema = z.strictObject({
  id: idSchema,
  question: textSchema,
  questionSide: sideSchema.default('source'),
  optionsSide: sideSchema.default('source'),
  options: optionsSchema,
});

const base = {
  id: idSchema,
  /** Itens treinados: alimentam o FSRS e a validação de cobertura. */
  trains: z
    .strictObject({ vocab: z.array(idSchema), grammar: z.array(idSchema) })
    .refine((t) => t.vocab.length + t.grammar.length > 0, 'o exercício não treina nenhum item'),
  /** Explicação curta mostrada quando a resposta falha. */
  explanation: richTextSchema,
};

const multipleChoice = z.strictObject({
  ...base,
  type: z.literal('multipleChoice'),
  prompt: textSchema,
  promptSide: sideSchema,
  optionsSide: sideSchema,
  options: optionsSchema,
});

const translation = z.strictObject({
  ...base,
  type: z.literal('translation'),
  direction: z.enum(['targetToSource', 'sourceToTarget']),
  prompt: textSchema,
  answers: answersSchema,
});

const wordBank = z
  .strictObject({
    ...base,
    type: z.literal('wordBank'),
    prompt: textSchema,
    /** Peças disponíveis, incluindo as que sobram. */
    bank: z.array(textSchema).min(2),
    answers: z.array(z.array(textSchema).min(2)).min(1, 'falta pelo menos uma resposta correta'),
    /** A primeira resposta escrita como deve ser, com maiúsculas e pontuação: é a que se mostra. */
    sentence: textSchema,
  })
  .refine(({ bank, answers }) => answers.every((answer) => canBuild(answer, bank)), {
    path: ['answers'],
    error: 'a resposta usa peças que não estão no banco',
  });

const fillBlanks = z
  .strictObject({
    ...base,
    type: z.literal('fillBlanks'),
    template: textSchema,
    translation: textSchema,
    blanks: z.array(z.strictObject({ answers: answersSchema, hint: textSchema.optional() })).min(1),
  })
  .refine(({ template, blanks }) => blanksMatch(template, blanks.length), {
    path: ['template'],
    error: 'as lacunas {1}, {2}… não correspondem à lista `blanks`',
  });

const matchPairs = z.strictObject({
  ...base,
  type: z.literal('matchPairs'),
  pairs: z
    .array(z.strictObject({ target: textSchema, source: textSchema }))
    .min(3)
    .max(8)
    .refine((pairs) => hasUniqueValues(pairs.map((pair) => pair.target)), 'pares ambíguos')
    .refine((pairs) => hasUniqueValues(pairs.map((pair) => pair.source)), 'pares ambíguos'),
});

const dictation = z.strictObject({
  ...base,
  type: z.literal('dictation'),
  phrase: phraseSchema,
  /** Outras grafias aceites além de `phrase.target`. */
  alternatives: z.array(acceptedSchema),
});

const listening = z.strictObject({
  ...base,
  type: z.literal('listening'),
  transcript: z.array(phraseSchema).min(1),
  questions: z.array(questionSchema).min(1),
});

const inflection = z.strictObject({
  ...base,
  type: z.literal('inflection'),
  lemma: textSchema,
  instruction: textSchema,
  cells: z
    .array(
      z.strictObject({
        label: textSchema,
        labelSide: sideSchema.default('target'),
        answers: answersSchema,
      }),
    )
    .min(1),
});

/** Escolher a forma correta (artigo, caso, concordância) numa frase com uma lacuna. */
const chooseForm = z
  .strictObject({
    ...base,
    type: z.literal('chooseForm'),
    template: textSchema,
    translation: textSchema,
    options: optionsSchema,
  })
  .refine(({ template }) => blanksMatch(template, 1), {
    path: ['template'],
    error: 'a frase tem de ter exatamente uma lacuna {1}',
  });

const reading = z.strictObject({
  ...base,
  type: z.literal('reading'),
  title: textSchema,
  paragraphs: z.array(phraseSchema).min(1),
  questions: z.array(questionSchema).min(1),
});

const freeWriting = z
  .strictObject({
    ...base,
    type: z.literal('freeWriting'),
    prompt: textSchema,
    minWords: z.int().positive(),
    maxWords: z.int().positive(),
    modelAnswer: phraseSchema,
    checklist: z.array(textSchema).min(2),
  })
  .refine(({ minWords, maxWords }) => minWords <= maxWords, {
    path: ['maxWords'],
    error: 'maxWords é menor do que minWords',
  });

const speaking = z.strictObject({
  ...base,
  type: z.literal('speaking'),
  phrase: phraseSchema,
  /** Transcrições aceites além de `phrase.target`. */
  alternatives: z.array(acceptedSchema),
});

export const exerciseSchema = z.discriminatedUnion('type', [
  multipleChoice,
  translation,
  wordBank,
  fillBlanks,
  matchPairs,
  dictation,
  listening,
  inflection,
  chooseForm,
  reading,
  freeWriting,
  speaking,
]);
export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseType = Exercise['type'];

function canBuild(answer: readonly string[], bank: readonly string[]): boolean {
  const available = [...bank];
  return answer.every((piece) => {
    const index = available.indexOf(piece);
    if (index === -1) return false;
    available.splice(index, 1);
    return true;
  });
}

function blanksMatch(template: string, count: number): boolean {
  const found = [...template.matchAll(BLANK_PATTERN)].map((match) => Number(match[1]));
  return found.length === count && found.every((value, index) => value === index + 1);
}
