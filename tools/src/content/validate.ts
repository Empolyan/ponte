import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  audioMapSchema,
  coursePath,
  courseSchema,
  countWords,
  findForbiddenCharacters,
  languageConfigSchema,
  plainText,
  levelExamSchema,
  registrySchema,
  unitSchema,
  type Exercise,
  type LanguageConfig,
  type Lesson,
  type NewForm,
  type Unit,
  type VocabItem,
} from '@ponte/core';
import type { z } from 'zod';
import { spokenInExam, spokenTexts } from '../audio/spoken.ts';
import { checkWordBank, checkWrongOptions } from './alternatives.ts';
import { checkAgainstCourse, checkGrading, checkTrainedWords } from './consistency.ts';
import { createCoverage, noteRichTexts, type Coverage } from './coverage.ts';
import { checkExam } from './exam.ts';
import { exerciseTexts } from './exercise-texts.ts';
import { createKnown, type Known } from './known.ts';
import { checkRhythm } from './rhythm.ts';
import { hasBrokenMarkup, normalise } from './text.ts';

export interface Issue {
  file: string;
  message: string;
}

/** Limites por unidade. Máximo de palavras: 6 lições × 8 palavras (docs/CONTENT_GUIDE.md). */
export const UNIT_LIMITS = { vocab: [10, 48], exercises: [15, 120] } as const;

/** Vezes que uma palavra se pratica na unidade que a ensina, sem contar o teste. */
export const MIN_PRACTICE = 2;

/** Parágrafos da explicação de uma nota. Mais do que isto, passa-se os olhos. */
export const MAX_NOTE_PARAGRAPHS = 4;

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

  /** Um nível novo pode entrar sem sons: a app usa a voz do dispositivo. Se os tiver, têm de estar todos. */
  const checkAudio = (file: string, texts: () => string[]) => {
    if (!existsSync(join(root, file))) return;
    const sounds = parse(file, audioMapSchema, readJson(file));
    if (!sounds) return;
    for (const text of texts()) {
      if (!Object.hasOwn(sounds, text)) report(file, `sem som: «${text}» (corre \`pnpm audio\`)`);
    }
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
    const coverage = createCoverage(language.code, report);
    const known = createKnown(language.code, course.sourceLanguage);
    const languages = { target: language, source: course.sourceLanguage };
    /** Tudo o que há para confrontar com as traduções do curso, depois de o ler todo. */
    const checked: { file: string; exercise: Exercise }[] = [];
    const items = new Map<string, VocabItem>();

    for (const { level, units, hasExam } of course.levels) {
      const levelPath = `${base}/${level.toLowerCase()}`;
      const taught: Unit[] = [];
      for (const folder of units) {
        const unitPath = `${levelPath}/${folder}`;
        const data = readUnit(unitPath, readJson);
        checkCharacters(unitPath, data, language, report);
        const unit = parse(unitPath, unitSchema, data);
        if (!unit) continue;
        checkUniqueIds(unitPath, unitIds(unit), ids, report);
        checkIdPrefix(unitPath, unit, `${level.toLowerCase()}-u${folder.slice(-2)}`, report);
        coverage.startUnit(`${unitPath}/unit.json`, unit);
        known.addUnit(unit);
        taught.push(unit);
        for (const item of unit.vocab) items.set(item.id, item);
        checked.push(
          ...unit.exercises.map((exercise) => ({ file: `${unitPath}/exercises.json`, exercise })),
        );
        checkUnit(unitPath, unit, language, { introduced, coverage, items }, report);
        checkRhythm(`${unitPath}/lessons.json`, unit, language.code, report);
        checkMarkup(unitPath, unit, report);
        checkAlternatives(unitPath, unit, language, known, report);
        checkAudio(`${unitPath}/audio.json`, () => spokenTexts(unit));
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
        coverage.startExam();
        for (const exercise of exercises) {
          checkTrains(examFile, exercise, introduced, report);
          coverage.exercise(exercise, examFile);
          checked.push({ file: examFile, exercise });
          checkWrongOptions(examFile, exercise, language.code, report);
          checkWordBank(examFile, exercise, known, language.code, report);
          checkRichText(examFile, exercise.id, [exercise.explanation], report);
        }
        checkExam(examFile, exam, taught, report);
        checkAudio(`${levelPath}/exam-audio.json`, () => spokenInExam(exam));
      }
    }
    // Uma unidade pode ensinar mais tarde outra tradução: os exercícios antigos também a aceitam.
    for (const { file, exercise } of checked) {
      checkGrading(file, exercise, languages, report);
      checkTrainedWords(file, exercise, items, language.code, report);
      checkAgainstCourse(file, exercise, known, languages, report);
    }
    coverage.reportUnusedExtras();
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

/** Percorre todos os textos de um valor JSON. */
function* strings(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (typeof value === 'object' && value !== null)
    for (const child of Object.values(value)) yield* strings(child);
}

function checkCharacters(file: string, data: unknown, language: LanguageConfig, report: Report) {
  for (const text of strings(data)) {
    for (const { character, replacement } of findForbiddenCharacters(text, language)) {
      report(file, `carácter proibido "${character}" (usa "${replacement}") em: ${text}`);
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
    ...unit.newForms.map((f) => f.id),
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

/** A app descobre a unidade de um item pelo início do id. */
function checkIdPrefix(file: string, unit: Unit, expected: string, report: Report) {
  if (unit.id !== expected)
    report(file, `o id da unidade é "${unit.id}", mas devia ser "${expected}"`);
  for (const id of unitIds(unit).slice(1)) {
    if (!id.startsWith(`${expected}.`))
      report(file, `o id "${id}" tem de começar por "${expected}."`);
  }
}

function checkTrains(file: string, exercise: Exercise, introduced: Introduced, report: Report) {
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
  {
    introduced,
    coverage,
    items: words,
  }: {
    introduced: Introduced;
    coverage: Coverage;
    /** Todas as palavras do curso, com as formas que as unidades lhes vão juntando. */
    items: Map<string, VocabItem>;
  },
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
  const vocab = new Map(unit.vocab.map((item) => [item.id, item]));
  const grammar = new Map(unit.grammar.map((note) => [note.id, note]));
  const newForms = new Map(unit.newForms.map((entry) => [entry.id, entry]));
  const dialogues = new Map(unit.dialogues.map((dialogue) => [dialogue.id, dialogue]));
  const unused = {
    vocab: new Set(unit.vocab.map((v) => v.id)),
    newForms: new Set(newForms.keys()),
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
    if (!exercise) return;
    checkTrains(file, exercise, introduced, report);
    coverage.exercise(exercise, `${file}/exercises.json`);
  };

  /** Junta as formas à palavra a partir daqui: antes deste passo, ninguém as aprendeu. */
  const addForms = (entry: NewForm) => {
    const word = words.get(entry.item);
    if (!word || !introduced.vocab.has(entry.item)) {
      report(file, `${entry.id}: a palavra "${entry.item}" ainda não foi ensinada`);
      return;
    }
    for (const form of Object.keys(entry.forms)) {
      if (!language.forms.includes(form)) {
        report(file, `${entry.id}: forma desconhecida "${form}"`);
      }
      if (form in word.forms) {
        report(file, `${entry.id}: "${word.target}" já tem a forma "${form}"`);
      }
    }
    checkMarks(file, { ...entry, target: word.target }, report);
    words.set(word.id, { ...word, forms: { ...word.forms, ...entry.forms } });
    coverage.forms(entry, `${file}/unit.json`);
  };

  const walk = (lesson: Lesson) => {
    for (const step of lesson.steps) {
      if (step.type === 'vocab') {
        for (const id of step.items) {
          use('vocab', id, step.id, introduced.vocab.has(id));
          introduced.vocab.add(id);
        }
        // Só depois de juntar todas: as palavras do mesmo passo aparecem juntas.
        const items = step.items.flatMap((id) => vocab.get(id) ?? []);
        coverage.teach(items, `${file}/vocab.json`);
      } else if (step.type === 'forms') {
        for (const id of step.items) use('newForms', id, step.id);
        for (const id of step.items) {
          const entry = newForms.get(id);
          if (entry) addForms(entry);
        }
      } else if (step.type === 'grammar') {
        use('grammar', step.note, step.id, introduced.grammar.has(step.note));
        introduced.grammar.add(step.note);
        const note = grammar.get(step.note);
        if (note) coverage.grammar(note, `${file}/grammar.json`);
      } else if (step.type === 'dialogue') {
        use('dialogue', step.dialogue, step.id);
        for (const line of dialogues.get(step.dialogue)?.lines ?? []) {
          coverage.check(line.target, { file: `${file}/dialogues.json`, id: line.id });
        }
      } else if (step.type === 'tip') {
        coverage.checkRich(step.body, { file: `${file}/lessons.json`, id: step.id });
      } else useExercise(step.exercise, step.id);
    }
  };
  unit.lessons.forEach(walk);
  walk(unit.review);
  for (const id of unit.test.exercises) useExercise(id, unit.test.id);

  const inTest = new Set(unit.test.exercises);
  /** O que se pratica: um texto livre não tem correção, por isso ninguém dá pelo erro. */
  const practice = unit.exercises.filter(
    ({ id, type }) => !inTest.has(id) && type !== 'freeWriting',
  );
  for (const item of unit.vocab) {
    const count = practice.filter(({ trains }) => trains.vocab.includes(item.id)).length;
    if (count < MIN_PRACTICE) {
      report(
        file,
        `${item.id}: só ${count} exercício(s) treinam esta palavra fora do teste; ` +
          `o mínimo é ${MIN_PRACTICE}`,
      );
    }
  }
  for (const { id, item, forms } of unit.newForms) {
    const texts = Object.values(forms);
    const isPractised = practice.some(
      (exercise) =>
        exercise.trains.vocab.includes(item) &&
        exerciseTexts(exercise).some(({ text }) => coverage.hasAny(text, texts)),
    );
    if (!isPractised) {
      report(
        file,
        `${id}: nenhum exercício fora do teste treina "${texts.join(', ')}". ` +
          `Junta um que use a forma nova e tenha "${item}" em "trains"`,
      );
    }
  }
  // A revisão diária só usa exercícios de lições e revisões, e a pessoa pode não ter voz.
  for (const note of unit.grammar) {
    const isReviewed = practice.some(
      (exercise) => !SOUND_TYPES.has(exercise.type) && exercise.trains.grammar.includes(note.id),
    );
    if (!isReviewed) {
      report(file, `${note.id}: falta um exercício sem som, fora do teste, que treine esta nota`);
    }
    const { length } = note.explanation;
    if (length > MAX_NOTE_PARAGRAPHS) {
      report(
        file,
        `${note.id}: a explicação tem ${length} parágrafos; o máximo é ${MAX_NOTE_PARAGRAPHS}`,
      );
    }
  }

  for (const exercise of unit.exercises) {
    if (exercise.type !== 'freeWriting') continue;
    const { id, modelAnswer, minWords, maxWords } = exercise;
    if (inTest.has(id)) {
      report(file, `${id}: um texto livre não tem nota, por isso não entra num teste`);
    }
    const count = countWords(modelAnswer.target);
    if (count < minWords || count > maxWords) {
      report(
        file,
        `${id}: a resposta-modelo tem ${count} palavras; pedem-se ${minWords} a ${maxWords}`,
      );
    }
  }

  for (const [kind, ids] of Object.entries(unused)) {
    for (const id of ids) report(file, `${kind} "${id}" nunca aparece numa lição`);
  }
}

function checkRichText(file: string, id: string, texts: string[], report: Report) {
  for (const text of texts) {
    if (hasBrokenMarkup(text)) {
      report(
        file,
        `${id}: marcação mal fechada ou dentro de outra em "${text}". ` +
          'Fecha cada [[ ]], ** e * sem os pôr uns dentro dos outros',
      );
    }
  }
}

function checkMarkup(file: string, unit: Unit, report: Report) {
  for (const item of unit.vocab) {
    const texts = item.notes.map((note) => note.text);
    checkRichText(`${file}/vocab.json`, item.id, texts, report);
  }
  for (const note of unit.grammar) {
    checkRichText(`${file}/grammar.json`, note.id, noteRichTexts(note), report);
  }
  for (const exercise of unit.exercises) {
    checkRichText(`${file}/exercises.json`, exercise.id, [exercise.explanation], report);
  }
  for (const step of [...unit.lessons, unit.review].flatMap((lesson) => lesson.steps)) {
    if (step.type === 'tip') checkRichText(`${file}/lessons.json`, step.id, [step.body], report);
  }
}

function checkAlternatives(
  file: string,
  unit: Unit,
  language: LanguageConfig,
  known: Known,
  report: Report,
) {
  for (const exercise of unit.exercises) {
    checkWrongOptions(`${file}/exercises.json`, exercise, language.code, report);
    checkWordBank(`${file}/exercises.json`, exercise, known, language.code, report);
  }
  for (const note of unit.grammar) {
    for (const { wrong, right } of note.commonMistakes) {
      if (normalise(wrong, language.code) === normalise(right, language.code)) {
        report(
          `${file}/grammar.json`,
          `${note.id}: em commonMistakes, "${wrong}" e "${right}" são iguais. Corrige "wrong"`,
        );
      }
    }
  }
}

function checkMarks(
  file: string,
  item: Pick<VocabItem, 'id' | 'target' | 'forms' | 'marks'>,
  report: Report,
) {
  for (const [key, marked] of Object.entries(item.marks ?? {})) {
    const value = key === 'target' ? item.target : item.forms[key];
    if (value === undefined) {
      report(
        file,
        `${item.id}: marks.${key} não corresponde a nada. Usa "target" ou uma chave de "forms"`,
      );
    } else if (plainText(marked) !== value) {
      report(
        file,
        `${item.id}: marks.${key} é "${marked}", mas sem as marcas tem de dar "${value}"`,
      );
    }
  }
}

const SOUND_TYPES: ReadonlySet<string> = new Set(['dictation', 'listening', 'speaking']);

function checkForms(file: string, item: VocabItem, language: LanguageConfig, report: Report) {
  checkMarks(file, item, report);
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
