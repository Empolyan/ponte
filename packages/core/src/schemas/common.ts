import { z } from 'zod';

/** Id estável, em ASCII minúsculo. Ex.: `a1-u01.v.casa`. Nunca é renomeado nem reutilizado. */
export const idSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:[-.][a-z0-9]+)*$/, 'id inválido: usa só a-z, 0-9, "-" e "."');

/** Texto visível: nunca vazio, sem espaços nas pontas e em Unicode NFC. */
export const textSchema = z
  .string()
  .min(1, 'texto vazio')
  .refine((value) => value === value.trim(), 'texto vazio ou com espaços no início ou no fim')
  .refine((value) => value === value.normalize('NFC'), 'texto não está em Unicode NFC');

/**
 * Texto de explicação na língua de origem, com marcação mínima:
 * `**negrito**`, `*itálico*` e `[[texto na língua-alvo]]` (recebe `lang` e áudio).
 */
export const richTextSchema = textSchema;

/**
 * Texto na língua-alvo com as partes que mudam entre `[ ]`: `[o] cas[ă]`. Ver `parseMarks`.
 */
export const markedTextSchema = textSchema.refine(
  (value) => /^(?:[^[\]]|\[[^[\]]+\])*$/.test(value),
  'marcas mal fechadas: usa [ ] à volta do que muda',
);

/** Etiqueta BCP 47. Ex.: `ro`, `pt-PT`. */
export const localeSchema = z
  .string()
  .regex(/^[a-z]{2,3}(?:-[A-Z][a-z]{3})?(?:-(?:[A-Z]{2}|\d{3}))?$/, 'código de língua inválido');

export const cefrLevelSchema = z.enum(['A1', 'A2', 'B1', 'B2']);
export type CefrLevel = z.infer<typeof cefrLevelSchema>;

/**
 * O ficheiro de som de cada texto na língua-alvo (ADR-027). O nome vem do que se diz e da voz: um som
 * que muda tem outro nome.
 */
export const audioMapSchema = z.record(
  textSchema,
  z.string().regex(/^[0-9a-f]{16}\.mp3$/, 'nome de ficheiro de som inválido'),
);
export type AudioMap = z.infer<typeof audioMapSchema>;

/** Frase na língua-alvo com a tradução na língua de origem. */
export const phraseSchema = z.strictObject({
  target: textSchema,
  source: textSchema,
});
export type Phrase = z.infer<typeof phraseSchema>;
