import { z } from 'zod';
import {
  audioPathSchema,
  cefrLevelSchema,
  idSchema,
  markedTextSchema,
  phraseSchema,
  richTextSchema,
  textSchema,
} from './common.ts';
import { exerciseSchema } from './exercise.ts';
import { partOfSpeechSchema } from './language.ts';

export const vocabItemSchema = z.strictObject({
  id: idSchema,
  target: textSchema,
  translations: z.array(textSchema).min(1),
  partOfSpeech: partOfSpeechSchema,
  /** Um dos géneros declarados na configuração da língua. */
  gender: idSchema.optional(),
  /** Formas flexionadas; as chaves são declaradas em `forms` na configuração da língua. */
  forms: z.record(idSchema, textSchema),
  /**
   * Como mostrar a palavra e as formas, com as partes que mudam entre `[ ]`. As chaves são `target`
   * ou uma chave de `forms`; sem as marcas, o texto tem de ser igual ao do campo.
   */
  marks: z.record(idSchema, markedTextSchema).optional(),
  /** Formas obrigatórias que esta palavra não tem (ex.: substantivo sem plural). */
  missingForms: z.array(idSchema),
  examples: z.array(phraseSchema).min(1),
  notes: z.array(
    z.strictObject({
      kind: z.enum(['falseFriend', 'register', 'usage', 'pronunciation']),
      text: richTextSchema,
    }),
  ),
  /** Páginas consultadas para confirmar a palavra (ex.: dexonline.ro). */
  sources: z.array(z.url({ protocol: /^https$/ })),
  audio: audioPathSchema.optional(),
});
export type VocabItem = z.infer<typeof vocabItemSchema>;

export const grammarNoteSchema = z.strictObject({
  id: idSchema,
  title: richTextSchema,
  summary: richTextSchema,
  explanation: z.array(richTextSchema).min(1),
  /** Comparação com a língua de origem. */
  comparison: richTextSchema,
  tables: z.array(
    z
      .strictObject({
        caption: richTextSchema,
        headers: z.array(richTextSchema).min(2),
        rows: z.array(z.array(richTextSchema)).min(1),
      })
      .refine(({ headers, rows }) => rows.every((row) => row.length === headers.length), {
        path: ['rows'],
        error: 'há linhas com um número de colunas diferente do cabeçalho',
      }),
  ),
  examples: z.array(phraseSchema).min(1),
  commonMistakes: z
    .array(z.strictObject({ wrong: textSchema, right: textSchema, why: richTextSchema }))
    .min(1),
});
export type GrammarNote = z.infer<typeof grammarNoteSchema>;

export const dialogueSchema = z
  .strictObject({
    id: idSchema,
    title: textSchema,
    speakers: z.array(z.strictObject({ id: idSchema, name: textSchema })).min(1),
    lines: z.array(phraseSchema.extend({ id: idSchema, speaker: idSchema })).min(2),
  })
  .refine(
    ({ speakers, lines }) => lines.every((line) => speakers.some((s) => s.id === line.speaker)),
    { path: ['lines'], error: 'há uma linha com um falante desconhecido' },
  );
export type Dialogue = z.infer<typeof dialogueSchema>;

/** Cada passo tem id próprio, para "Reportar erro" indicar o sítio exato. */
export const stepSchema = z.discriminatedUnion('type', [
  z.strictObject({
    id: idSchema,
    type: z.literal('vocab'),
    items: z.array(idSchema).min(1).max(5),
  }),
  z.strictObject({ id: idSchema, type: z.literal('grammar'), note: idSchema }),
  z.strictObject({ id: idSchema, type: z.literal('dialogue'), dialogue: idSchema }),
  z.strictObject({
    id: idSchema,
    type: z.literal('tip'),
    title: textSchema,
    body: richTextSchema,
  }),
  z.strictObject({ id: idSchema, type: z.literal('exercise'), exercise: idSchema }),
]);
export type Step = z.infer<typeof stepSchema>;

export const lessonSchema = z.strictObject({
  id: idSchema,
  title: textSchema,
  goal: textSchema,
  minutes: z.int().min(3).max(20),
  steps: z.array(stepSchema).min(1),
});
export type Lesson = z.infer<typeof lessonSchema>;

const passingScoreSchema = z.number().min(0.5).max(1);

export const unitSchema = z.strictObject({
  id: idSchema,
  /** Título na língua-alvo; marca-se só o artigo: `[O] familie`. */
  title: markedTextSchema,
  titleTranslation: textSchema,
  description: textSchema,
  objectives: z
    .array(
      z.strictObject({
        id: idSchema,
        skill: z.enum(['listening', 'reading', 'speaking', 'writing', 'interaction']),
        /** Descritor "consigo…" do QECR. */
        text: textSchema,
      }),
    )
    .min(2),
  vocab: z.array(vocabItemSchema).min(1),
  grammar: z.array(grammarNoteSchema).min(1),
  dialogues: z.array(dialogueSchema),
  exercises: z.array(exerciseSchema).min(1),
  /**
   * Palavras na língua-alvo que aparecem sem serem vocabulário: nomes próprios e expressões fixas
   * ainda por explicar. O validador recusa qualquer outra palavra que não tenha sido ensinada.
   */
  extraWords: z.array(textSchema),
  lessons: z.array(lessonSchema).min(4).max(6),
  review: lessonSchema,
  test: z.strictObject({
    id: idSchema,
    passingScore: passingScoreSchema,
    exercises: z.array(idSchema).min(5),
  }),
});
export type Unit = z.infer<typeof unitSchema>;

export const levelExamSchema = z.strictObject({
  id: idSchema,
  level: cefrLevelSchema,
  passingScore: passingScoreSchema,
  sections: z
    .array(
      z.strictObject({
        id: idSchema,
        title: textSchema,
        exercises: z.array(exerciseSchema).min(1),
      }),
    )
    .min(1),
});
export type LevelExam = z.infer<typeof levelExamSchema>;
