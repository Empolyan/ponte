import { z } from 'zod';
import { idSchema, localeSchema, textSchema } from './common.ts';

export const partOfSpeechSchema = z.enum([
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'determiner',
  'numeral',
  'preposition',
  'conjunction',
  'interjection',
  'expression',
]);
export type PartOfSpeech = z.infer<typeof partOfSpeechSchema>;

const characterSchema = z.string().regex(/^.$/u, 'tem de ser 1 carácter');

/** Tudo o que é específico de uma língua-alvo é declarado aqui, nunca no código da app. */
export const languageConfigSchema = z.strictObject({
  code: localeSchema,
  nativeName: textSchema,
  direction: z.enum(['ltr', 'rtl']),
  /** Teclas mostradas por cima do campo de texto. */
  specialCharacters: z.array(
    z.strictObject({
      lower: characterSchema,
      upper: characterSchema,
      /** Sinal que distingue a letra: a interface explica qual falta. */
      sign: z.enum(['breve', 'circumflex', 'commaBelow']),
    }),
  ),
  /** Caracteres proibidos no conteúdo, com o substituto correto. */
  forbiddenCharacters: z.array(
    z.strictObject({ character: characterSchema, replacement: characterSchema }),
  ),
  /** Equivalências aceites como "quase certo" (ex.: diacrítico em falta). */
  diacriticFolding: z.record(characterSchema, z.string().min(1)),
  genders: z.array(idSchema),
  /** Formas flexionadas que um item pode declarar, e as obrigatórias por classe gramatical. */
  forms: z.array(idSchema),
  requiredForms: z.partialRecord(partOfSpeechSchema, z.array(idSchema)),
  tts: z.strictObject({ locale: localeSchema, piperVoice: z.string().min(1).optional() }),
});
export type LanguageConfig = z.infer<typeof languageConfigSchema>;
