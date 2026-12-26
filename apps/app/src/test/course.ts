import { courseSchema, unitSchema, type LevelExam, type Unit } from '@ponte/core';
import type { QueryClient } from '@tanstack/react-query';
import {
  courseQuery,
  examQuery,
  examRefs,
  unitQuery,
  unitTitleQuery,
  type CourseData,
  type UnitRef,
} from '../features/course/content.ts';
import { languages } from './unit.ts';

const SYLLABLES = ['ba', 'de', 'fi', 'go', 'lu', 'me', 'ni', 'po', 'ru', 'ta'];
/** Palavra inventada, diferente para cada número, e a sua tradução. */
export const word = (n: number) => {
  const root = Array.from(String(n + 100), (digit) => SYLLABLES[Number(digit)]).join('');
  return { target: `${root}r`, source: `${root}p` };
};
export const WORDS_PER_LESSON = 3;

/**
 * Unidade inventada, com 4 lições. Cada uma ensina 3 palavras e uma nota. Cada palavra traduz-se nos
 * dois sentidos; a nota da lição 2 só se treina a ouvir.
 */
export function makeUnit(number: number): Unit {
  const u = `t-u${String(number).padStart(2, '0')}`;
  const explanation = 'Assim.';
  const lessons = [1, 2, 3, 4].map((l) => {
    const words = Array.from({ length: WORDS_PER_LESSON }, (_, i) => ({
      id: `${u}.v.l${l}-${i + 1}`,
      ...word((number - 1) * 12 + (l - 1) * 3 + i),
    }));
    const note = `${u}.g.l${l}`;
    const [first = { id: '', target: '', source: '' }] = words;
    const translate = (direction: 'targetToSource' | 'sourceToTarget') =>
      words.map(({ id, target, source }, i) => ({
        id: `${u}.ex.l${l}-${direction === 'targetToSource' ? 'read' : 'write'}-${i + 1}`,
        type: 'translation',
        direction,
        trains: { vocab: [id], grammar: [] },
        explanation,
        prompt: direction === 'targetToSource' ? target : source,
        answers: [direction === 'targetToSource' ? source : target],
      }));
    const trainsNote = { vocab: [], grammar: [note] };
    const about =
      l === 2
        ? {
            type: 'dictation',
            phrase: { target: `${first.target}!`, source: `${first.source}!` },
            alternatives: [],
          }
        : {
            type: 'chooseForm',
            template: `{1} ${first.target}`,
            translation: `um ${first.source}`,
            options: [
              { id: 'a', text: 'un', correct: true },
              { id: 'b', text: 'o', correct: false },
            ],
          };
    return {
      words,
      note,
      exercises: [
        ...translate('targetToSource'),
        ...translate('sourceToTarget'),
        { ...about, id: `${u}.ex.l${l}-note`, trains: trainsNote, explanation },
      ],
    };
  });
  const lesson = (id: string, title: string, steps: object[]) => ({
    id: `${u}.${id}`,
    title,
    goal: `Objetivo ${id}.`,
    minutes: 5,
    steps,
  });
  const exerciseStep = (id: string) => ({ id: `${id}.s`, type: 'exercise', exercise: id });
  const reading = lessons.flatMap(({ exercises }) =>
    exercises.map(({ id }) => id).filter((id) => id.includes('-read-')),
  );
  return unitSchema.parse({
    id: u,
    title: `Titlu ${number}`,
    titleTranslation: `Título ${number}`,
    description: 'Teste.',
    objectives: [
      { id: `${u}.o1`, skill: 'speaking', text: 'Consigo.' },
      { id: `${u}.o2`, skill: 'reading', text: 'Consigo.' },
    ],
    vocab: lessons.flatMap(({ words }) =>
      words.map(({ id, target, source }) => ({
        id,
        target,
        translations: [source],
        partOfSpeech: 'expression',
        forms: {},
        missingForms: [],
        examples: [{ target: `${target}.`, source: `${source}.` }],
        notes: [],
        sources: [],
      })),
    ),
    grammar: lessons.map(({ note }, i) => ({
      id: note,
      title: `Nota ${number}.${i + 1}`,
      summary: 'Uma regra.',
      explanation: ['Assim.'],
      comparison: 'Igual.',
      tables: [],
      examples: [{ target: 'un frate', source: 'um irmão' }],
      commonMistakes: [{ wrong: 'o frate', right: 'un frate', why: 'É masculino.' }],
    })),
    dialogues: [],
    exercises: lessons.flatMap(({ exercises }) => exercises),
    extraWords: [],
    lessons: lessons.map(({ words, note, exercises }, i) =>
      lesson(`l${i + 1}`, `Lição ${number}.${i + 1}`, [
        { id: `${u}.l${i + 1}.s.words`, type: 'vocab', items: words.map(({ id }) => id) },
        { id: `${u}.l${i + 1}.s.note`, type: 'grammar', note },
        ...exercises.map(({ id }) => exerciseStep(id)),
      ]),
    ),
    review: lesson('rev', 'Revisão', reading.slice(0, 4).map(exerciseStep)),
    test: { id: `${u}.test`, passingScore: 0.7, exercises: reading.slice(4, 9) },
  });
}

/** Unidades previstas em cada nível, e quantas das que se dão ficam no A1. O resto vai para o A2. */
export interface CourseShape {
  plannedUnits?: number;
  inFirstLevel?: number;
  /** Exame do A1. */
  exam?: LevelExam | undefined;
}

/** Curso inventado. Não depende de quantas unidades tem o curso verdadeiro. */
export function makeCourse(
  units: readonly Unit[],
  { plannedUnits = units.length + 2, inFirstLevel = units.length, exam }: CourseShape = {},
): CourseData {
  const levels = [
    { level: 'A1' as const, title: 'Primeiros passos', ids: units.slice(0, inFirstLevel) },
    { level: 'A2' as const, title: 'Vida quotidiana', ids: units.slice(inFirstLevel) },
  ].map(({ ids, ...level }) => ({
    ...level,
    refs: ids.map(({ id }, i): UnitRef => {
      const folder = `unit-${String(i + 1).padStart(2, '0')}`;
      return { id, level: level.level, number: i + 1, folder };
    }),
  }));
  const course = courseSchema.parse({
    id: 'ro-pt-pt',
    targetLanguage: 'ro',
    sourceLanguage: 'pt-PT',
    title: 'Curso inventado',
    description: 'Para testes.',
    levels: levels.map(({ level, title, refs }) => ({
      level,
      title,
      description: title,
      units: refs.map(({ folder }) => folder),
      plannedUnits,
      hasExam: level === exam?.level,
    })),
  });
  return {
    course,
    language: languages,
    refs: levels.flatMap(({ refs }) => refs),
    exams: examRefs(course, (level) => level === exam?.level),
  };
}

/** Põe o curso inventado no lugar do verdadeiro. */
export function seedCourse(client: QueryClient, units: readonly Unit[], shape?: CourseShape) {
  const data = makeCourse(units, shape);
  client.setQueryData(courseQuery.queryKey, data);
  for (const ref of data.exams) client.setQueryData(examQuery(ref).queryKey, shape?.exam);
  for (const [i, ref] of data.refs.entries()) {
    const unit = units[i];
    if (!unit) continue;
    client.setQueryData(unitQuery(ref).queryKey, unit);
    client.setQueryData(unitTitleQuery(ref).queryKey, unit);
  }
}
