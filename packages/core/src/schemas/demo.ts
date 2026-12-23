import { z } from 'zod';
import { cefrLevelSchema, idSchema, localeSchema, textSchema } from './common.ts';
import { grammarNoteSchema, vocabItemSchema } from './content.ts';
import { exerciseSchema } from './exercise.ts';

/** Texto na língua-alvo com as partes que mudam entre `[ ]`. Ver `parseMarks`. */
const markedTextSchema = textSchema;

/** Dados de exemplo da Fase 2. Saem quando houver unidades e progresso verdadeiros. */
export const demoSchema = z.strictObject({
  courseId: idSchema,
  targetLanguage: localeSchema,
  sourceLanguage: localeSchema,
  level: cefrLevelSchema,
  streakDays: z.int().nonnegative(),
  units: z
    .array(
      z.strictObject({
        id: idSchema,
        title: markedTextSchema,
        translation: textSchema,
        lessons: z.int().positive(),
        lessonsDone: z.int().nonnegative(),
      }),
    )
    .min(1),
  nextLesson: z.strictObject({ unit: idSchema, number: z.int().positive(), minutes: z.int() }),
  dueWords: z.int().nonnegative(),
  vocab: z
    .array(
      z.strictObject({
        item: vocabItemSchema,
        unitNumber: z.int().positive(),
        state: z.enum(['new', 'learning', 'known']),
        headword: markedTextSchema,
        /** Só substantivos nesta amostra. */
        forms: z.array(
          z.strictObject({
            form: z.enum(['singular', 'plural', 'definite']),
            target: markedTextSchema,
            source: textSchema,
          }),
        ),
        example: markedTextSchema,
      }),
    )
    .min(1),
  grammar: z.array(z.strictObject({ note: grammarNoteSchema, unitNumber: z.int().positive() })),
  exercises: z.array(exerciseSchema).min(1),
  progress: z.strictObject({
    /** Minutos dos últimos sete dias, do mais antigo para hoje. */
    minutesByDay: z.array(z.int().nonnegative()).length(7),
    dailyGoalMinutes: z.int().positive(),
    totalMinutes: z.int().nonnegative(),
    wordsLearned: z.int().nonnegative(),
    accuracy: z.number().min(0).max(1),
  }),
});
export type Demo = z.infer<typeof demoSchema>;
