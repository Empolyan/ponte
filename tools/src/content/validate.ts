import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  coursePath,
  courseSchema,
  findForbiddenCharacters,
  languageConfigSchema,
  levelExamSchema,
  registrySchema,
  unitSchema,
  type Exercise,
  type LanguageConfig,
  type Lesson,
  type Unit,
  type VocabItem,
} from '@ponte/core';
import type { z } from 'zod';

export interface Issue {
  file: string;
  message: string;
}

/** Limites por unidade. Máximo de palavras: 6 lições × 8 palavras (docs/CONTENT_GUIDE.md). */
export const UNIT_LIMITS = { vocab: [10, 48], exercises: [15, 120] } as const;

/** Ficheiros de cada unidade; `unit.json` tem os restantes campos. */
const UNIT_PARTS = ['vocab', 'grammar', 'dialogues', 'exercises', 'lessons'] as const;

/** Valida todo o conteúdo a partir da pasta `packages/content`. */
export function validateContent(root: string): Issue[] {
  const issues: Issue[] = [];
  const report = (file: string, message: string) => issues.push({ file, message });

  const readJson = (file: string): unknown => {
    const path = join(root, file);
    if (!existsSync(path)) {
      report(file, 'o ficheiro não existe');
      return undefined;
    }
    try {
      return JSON.parse(readFileSync(path, 'utf8')) as unknown;
    } catch (error) {
      report(file, `JSON inválido: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  };

  const parse = <T extends z.ZodType>(
    file: string,
    schema: T,
    data: unknown,
  ): z.infer<T> | undefined => {
    if (data === undefined) return undefined;
    const result = schema.safeParse(data);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      report(file, `${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
    }
    return undefined;
  };

  const registry = parse('registry.json', registrySchema, readJson('registry.json'));
  const courseIds = new Set<string>();

  for (const entry of registry?.courses ?? []) {
    if (courseIds.has(entry.id)) report('registry.json', `curso repetido: ${entry.id}`);
    courseIds.add(entry.id);

    const languageFile = `languages/${entry.targetLanguage}.json`;
    const language = parse(languageFile, languageConfigSchema, readJson(languageFile));
    const base = coursePath(entry);
    const courseFile = `${base}/course.json`;
    const courseData = readJson(courseFile);
    const course = parse(courseFile, courseSchema, courseData);
    if (!language || !course) continue;

    if (language.code !== entry.targetLanguage) {
      report(languageFile, `code é "${language.code}", mas devia ser "${entry.targetLanguage}"`);
    }
    for (const key of ['id', 'targetLanguage', 'sourceLanguage'] as const) {
      if (course[key] !== entry[key]) report(courseFile, `${key} não coincide com registry.json`);
    }
    checkCharacters(courseFile, courseData, language, report);

    // Os ids são únicos em todo o curso; vocabulário e gramática acumulam-se de unidade em unidade.
    const ids = new Map<string, string>();
    const introduced: Introduced = { vocab: new Set(), grammar: new Set() };

    for (const { level, units, hasExam } of course.levels) {
      const levelPath = `${base}/${level.toLowerCase()}`;
      for (const folder of units) {
        const unitPath = `${levelPath}/${folder}`;
        const data = readUnit(unitPath, readJson);
        checkCharacters(unitPath, data, language, report);
        const unit = parse(unitPath, unitSchema, data);
        if (!unit) continue;
        checkUniqueIds(unitPath, unitIds(unit), ids, report);
        checkUnit(unitPath, unit, language, introduced, report);
        checkAudio(unitPath, unit, join(root, base, 'audio'), report);
      }
      if (hasExam) {
        const examFile = `${levelPath}/exam.json`;
        const data = readJson(examFile);
        checkCharacters(examFile, data, language, report);
        const exam = parse(examFile, levelExamSchema, data);
        if (!exam) continue;
        if (exam.level !== level) report(examFile, `level devia ser ${level}`);
        const exercises = exam.sections.flatMap((section) => section.exercises);
        checkUniqueIds(
          examFile,
          [exam.id, ...exam.sections.map((s) => s.id), ...exercises.map((e) => e.id)],
          ids,
          report,
        );
        for (const exercise of exercises) checkCoverage(examFile, exercise, introduced, report);
        checkAudio(examFile, exam, join(root, base, 'audio'), report);
      }
    }
  }
  return issues;
}

type Report = (file: string, message: string) => void;
interface Introduced {
  vocab: Set<string>;
  grammar: Set<string>;
}

function readUnit(path: string, readJson: (file: string) => unknown): unknown {
  const main = readJson(`${path}/unit.json`);
  if (typeof main !== 'object' || main === null) return undefined;
  const parts = UNIT_PARTS.map((part) => [part, readJson(`${path}/${part}.json`)] as const);
  return { ...main, ...Object.fromEntries(parts) };
}

/** Percorre todos os textos de um valor JSON, com a chave onde aparecem. */
function* strings(value: unknown, key = ''): Generator<{ key: string; text: string }> {
  if (typeof value === 'string') yield { key, text: value };
  else if (Array.isArray(value)) for (const item of value) yield* strings(item, key);
  else if (typeof value === 'object' && value !== null)
    for (const [childKey, child] of Object.entries(value)) yield* strings(child, childKey);
}

function checkCharacters(file: string, data: unknown, language: LanguageConfig, report: Report) {
  for (const { text } of strings(data)) {
    for (const { character, replacement } of findForbiddenCharacters(text, language)) {
      report(file, `carácter proibido "${character}" (usa "${replacement}") em: ${text}`);
    }
  }
}

function checkAudio(file: string, data: unknown, audioRoot: string, report: Report) {
  for (const { key, text } of strings(data)) {
    if (key === 'audio' && !existsSync(join(audioRoot, text))) {
      report(file, `ficheiro de áudio em falta: ${text}`);
    }
  }
}

function unitIds(unit: Unit): string[] {
  const lessons = [...unit.lessons, unit.review];
  return [
    unit.id,
    unit.test.id,
    ...unit.objectives.map((o) => o.id),
    ...unit.vocab.map((v) => v.id),
    ...unit.grammar.map((g) => g.id),
    ...unit.dialogues.flatMap((d) => [d.id, ...d.lines.map((line) => line.id)]),
    ...unit.exercises.map((e) => e.id),
    ...lessons.flatMap((lesson) => [lesson.id, ...lesson.steps.map((step) => step.id)]),
  ];
}

function checkUniqueIds(file: string, found: string[], ids: Map<string, string>, report: Report) {
  for (const id of found) {
    const previous = ids.get(id);
    if (previous !== undefined) report(file, `id repetido: ${id} (já usado em ${previous})`);
    ids.set(id, file);
  }
}

function checkCoverage(file: string, exercise: Exercise, introduced: Introduced, report: Report) {
  for (const kind of ['vocab', 'grammar'] as const) {
    for (const id of exercise.trains[kind]) {
      if (!introduced[kind].has(id)) {
        report(file, `${exercise.id}: treina "${id}", que ainda não foi introduzido`);
      }
    }
  }
}

function checkUnit(
  file: string,
  unit: Unit,
  language: LanguageConfig,
  introduced: Introduced,
  report: Report,
) {
  for (const [kind, [min, max]] of Object.entries(UNIT_LIMITS)) {
    const count = unit[kind as keyof typeof UNIT_LIMITS].length;
    if (count < min || count > max) {
      report(file, `${kind}: ${count} itens; o limite é ${min}–${max}`);
    }
  }
  for (const item of unit.vocab) checkForms(file, item, language, report);

  const exercises = new Map(unit.exercises.map((exercise) => [exercise.id, exercise]));
  const unused = {
    vocab: new Set(unit.vocab.map((v) => v.id)),
    grammar: new Set(unit.grammar.map((g) => g.id)),
    dialogue: new Set(unit.dialogues.map((d) => d.id)),
    exercise: new Set(exercises.keys()),
  };
  const use = (kind: keyof typeof unused, id: string, where: string, known = false) => {
    if (!unused[kind].delete(id) && !known) {
      report(file, `${where}: "${id}" não existe nesta unidade ou é usado duas vezes`);
    }
  };
  const useExercise = (id: string, where: string) => {
    use('exercise', id, where);
    const exercise = exercises.get(id);
    if (exercise) checkCoverage(file, exercise, introduced, report);
  };

  const walk = (lesson: Lesson) => {
    for (const step of lesson.steps) {
      if (step.type === 'vocab') {
        for (const id of step.items) {
          use('vocab', id, step.id, introduced.vocab.has(id));
          introduced.vocab.add(id);
        }
      } else if (step.type === 'grammar') {
        use('grammar', step.note, step.id, introduced.grammar.has(step.note));
        introduced.grammar.add(step.note);
      } else if (step.type === 'dialogue') use('dialogue', step.dialogue, step.id);
      else if (step.type === 'exercise') useExercise(step.exercise, step.id);
    }
  };
  unit.lessons.forEach(walk);
  walk(unit.review);
  for (const id of unit.test.exercises) useExercise(id, unit.test.id);

  for (const [kind, ids] of Object.entries(unused)) {
    for (const id of ids) report(file, `${kind} "${id}" nunca aparece numa lição`);
  }
}

function checkForms(file: string, item: VocabItem, language: LanguageConfig, report: Report) {
  if (item.partOfSpeech === 'noun' && language.genders.length > 0 && !item.gender) {
    report(file, `${item.id}: falta o género`);
  }
  if (item.gender && !language.genders.includes(item.gender)) {
    report(file, `${item.id}: género desconhecido "${item.gender}"`);
  }
  for (const form of [...Object.keys(item.forms), ...item.missingForms]) {
    if (!language.forms.includes(form)) report(file, `${item.id}: forma desconhecida "${form}"`);
  }
  for (const form of language.requiredForms[item.partOfSpeech] ?? []) {
    if (!(form in item.forms) && !item.missingForms.includes(form)) {
      report(file, `${item.id}: falta a forma "${form}" (ou indica-a em missingForms)`);
    }
  }
}
