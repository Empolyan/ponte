import { z } from 'zod';
import { cefrLevelSchema, idSchema, localeSchema, textSchema } from './common.ts';

export const courseSchema = z
  .strictObject({
    id: idSchema,
    targetLanguage: localeSchema,
    sourceLanguage: localeSchema,
    title: textSchema,
    description: textSchema,
    levels: z.array(
      z.strictObject({
        level: cefrLevelSchema,
        title: textSchema,
        description: textSchema,
        /** Pastas das unidades, pela ordem do curso (ex.: `unit-01`). */
        units: z.array(z.string().regex(/^unit-\d{2}$/)),
        hasExam: z.boolean(),
      }),
    ),
  })
  .refine(({ levels }) => new Set(levels.map((l) => l.level)).size === levels.length, {
    path: ['levels'],
    error: 'níveis repetidos',
  });
export type Course = z.infer<typeof courseSchema>;

/** Lista dos pares de línguas disponíveis. A pasta é `courses/<alvo>/<origem>/`. */
export const registrySchema = z.strictObject({
  courses: z
    .array(
      z.strictObject({
        id: idSchema,
        targetLanguage: localeSchema,
        sourceLanguage: localeSchema,
      }),
    )
    .min(1),
});
export type Registry = z.infer<typeof registrySchema>;
export type RegistryEntry = Registry['courses'][number];

export const coursePath = (entry: Pick<RegistryEntry, 'targetLanguage' | 'sourceLanguage'>) =>
  `courses/${entry.targetLanguage}/${entry.sourceLanguage}`;
