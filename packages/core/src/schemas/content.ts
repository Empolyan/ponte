import { z } from 'zod';
import {
  cefrLevelSchema,
  idSchema,
  markedTextSchema,
  phraseSchema,
  richTextSchema,
  textSchema,
  type CefrLevel,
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
});
export type VocabItem = z.infer<typeof vocabItemSchema>;

/**
 * Formas de uma palavra já ensinada, que só agora se aprendem (o particípio de um verbo do nível
 * anterior). Aparecem num passo `forms`; até lá, a ficha da palavra não as mostra.
 */
export const newFormSchema = z.strictObject({
  id: idSchema,
  /** Palavra a que se juntam, desta unidade ou de uma anterior. */
  item: idSchema,
  forms: vocabItemSchema.shape.forms.refine(
    (forms) => Object.keys(forms).length > 0,
    'falta pelo menos uma forma',
  ),
  marks: vocabItemSchema.shape.marks,
  examples: z.array(phraseSchema),
});
export type NewForm = z.infer<typeof newFormSchema>;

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
  /** Formas novas de palavras já dadas: ids de `newForms`. */
  z.strictObject({
    id: idSchema,
    type: z.literal('forms'),
    items: z.array(idSchema).min(1).max(6),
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
  newForms: z.array(newFormSchema).default([]),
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

/** Partes do exame, por esta ordem. A última é opcional e não conta para a nota. */
export const examSkillSchema = z.enum([
  'listening',
  'reading',
  'vocabularyGrammar',
  'writing',
  'speaking',
]);
export type ExamSkill = z.infer<typeof examSkillSchema>;

/** Id do exame de um nível, para saber o que está feito sem carregar o ficheiro. */
export const examIdOf = (level: CefrLevel) => `${level.toLowerCase()}.exam`;

const examSectionSchema = z
  .strictObject({
    id: idSchema,
    skill: examSkillSchema,
    exercises: z.array(exerciseSchema).min(1),
  })
  // Sem som, a parte toda tem de se poder saltar.
  .refine(
    ({ skill, exercises }) =>
      skill !== 'listening' ||
      exercises.every(({ type }) => type === 'listening' || type === 'dictation'),
    { path: ['exercises'], error: 'a parte de ouvir só pode ter exercícios de ouvir e ditados' },
  )
  .refine(
    ({ skill, exercises }) =>
      exercises.every(({ type }) => (type === 'speaking') === (skill === 'speaking')),
    {
      path: ['exercises'],
      error: 'os exercícios de falar ficam todos na parte de falar, sozinhos',
    },
  );

/** Exame de fim de nível: `<nível>/exam.json`. */
export const levelExamSchema = z
  .strictObject({
    id: idSchema,
    level: cefrLevelSchema,
    /** Duração estimada, para mostrar antes de começar. Não é um limite. */
    minutes: z.int().min(5).max(120),
    passingScore: passingScoreSchema,
    sections: z.array(examSectionSchema),
  })
  .refine(
    ({ sections }) => {
      const found = sections.map(({ skill }) => skill).join();
      const all = examSkillSchema.options;
      return found === all.join() || found === all.slice(0, -1).join();
    },
    {
      path: ['sections'],
      error: `as partes têm de ser, por esta ordem: ${examSkillSchema.options.join(', ')} (a última é opcional)`,
    },
  )
  .superRefine(({ id, level, sections }, context) => {
    const expected = examIdOf(level);
    if (id !== expected) {
      context.addIssue({ code: 'custom', path: ['id'], message: `o id devia ser "${expected}"` });
      return;
    }
    for (const [index, section] of sections.entries()) {
      for (const inner of [section.id, ...section.exercises.map((exercise) => exercise.id)]) {
        if (inner.startsWith(`${expected}.`)) continue;
        context.addIssue({
          code: 'custom',
          path: ['sections', index],
          message: `o id "${inner}" tem de começar por "${expected}."`,
        });
      }
    }
  });
export type LevelExam = z.infer<typeof levelExamSchema>;
