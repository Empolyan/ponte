import registryData from '@ponte/content/registry.json';
import {
  coursePath,
  courseSchema,
  languageConfigSchema,
  registrySchema,
  unitSchema,
  type CefrLevel,
  type Course,
  type Progress,
  type Unit,
} from '@ponte/core';
import { queryOptions, useSuspenseQueries, useSuspenseQuery } from '@tanstack/react-query';
import type { CourseLanguage } from '../../components/courseLanguage.ts';

type Files = Record<string, () => Promise<unknown>>;

// Cada ficheiro é um pedaço próprio da app: só se carrega quando é preciso, e o service worker
// guarda-os todos, por isso também existem sem internet.
const contentFiles: Files = {
  ...import.meta.glob<unknown>('../../../../../packages/content/languages/*.json', {
    import: 'default',
  }),
  ...import.meta.glob<unknown>('../../../../../packages/content/courses/*/*/course.json', {
    import: 'default',
  }),
};
const unitFiles: Files = import.meta.glob<unknown>(
  '../../../../../packages/content/courses/*/*/*/unit-*/*.json',
  { import: 'default' },
);

function loadFile(files: Files, path: string) {
  const load = Object.entries(files).find(([file]) => file.endsWith(`/packages/content/${path}`));
  if (!load) throw new Error(`Content not found: ${path}`);
  return load[1]();
}

function firstCourse() {
  const [entry] = registrySchema.parse(registryData).courses;
  if (!entry) throw new Error('Empty registry');
  return entry;
}
/** Por agora só há um curso. Quando houver mais, é aqui que entra a escolha da pessoa. */
export const activeCourse = firstCourse();

/** Unidade que existe no curso, antes de ser carregada. */
export interface UnitRef {
  /** Início dos ids de tudo o que tem lá dentro: `a1-u01`. */
  id: string;
  level: CefrLevel;
  number: number;
  /** `a1/unit-01` */
  folder: string;
}

/** Unidades prontas, pela ordem do curso. O id segue a regra de `docs/CONTENT_GUIDE.md`. */
const unitRefs = ({ levels }: Course): UnitRef[] =>
  levels.flatMap(({ level, units }) =>
    units.map((folder, index) => ({
      id: `${level.toLowerCase()}-${folder.replace('unit-', 'u')}`,
      level,
      number: index + 1,
      folder: `${level.toLowerCase()}/${folder}`,
    })),
  );

export interface CourseData {
  course: Course;
  language: CourseLanguage;
  refs: UnitRef[];
}

async function loadCourse(): Promise<CourseData> {
  const { targetLanguage, sourceLanguage } = activeCourse;
  const [courseData, languageData] = await Promise.all([
    loadFile(contentFiles, `${coursePath(activeCourse)}/course.json`),
    loadFile(contentFiles, `languages/${targetLanguage}.json`),
  ]);
  const course = courseSchema.parse(courseData);
  const target = languageConfigSchema.parse(languageData);
  return { course, language: { target, source: sourceLanguage }, refs: unitRefs(course) };
}

/** Junta os seis ficheiros da unidade (ADR-006) e valida o conjunto. */
async function loadUnit({ id, folder }: UnitRef): Promise<Unit> {
  const load = (part: string) =>
    loadFile(unitFiles, `${coursePath(activeCourse)}/${folder}/${part}.json`);
  const [base, vocab, grammar, dialogues, exercises, lessons] = await Promise.all(
    ['unit', 'vocab', 'grammar', 'dialogues', 'exercises', 'lessons'].map(load),
  );
  const unit = unitSchema.parse({
    ...(base as object),
    ...{ vocab, grammar, dialogues, exercises, lessons },
  });
  if (unit.id !== id) throw new Error(`Unexpected unit id: ${unit.id}`);
  return unit;
}

// O conteúdo vem do próprio dispositivo: não muda e não espera por ligação à internet.
const local = { staleTime: Infinity, gcTime: Infinity, networkMode: 'always' } as const;

export const courseQuery = queryOptions({ queryKey: ['course'], queryFn: loadCourse, ...local });
export const unitQuery = (ref: UnitRef) =>
  queryOptions({ queryKey: ['unit', ref.id], queryFn: () => loadUnit(ref), ...local });

export const useCourse = () => useSuspenseQuery(courseQuery).data;

/** Unidade a que pertence um id do curso: `a1-u01.l1` → `a1-u01`. */
export const findUnitRef = (refs: readonly UnitRef[], id: string) =>
  refs.find((ref) => ref.id === id.split('.')[0]);

/** Unidades já começadas e a que vem a seguir: só estas é que a app precisa de carregar. */
export function openUnitRefs(refs: readonly UnitRef[], { lessons }: Pick<Progress, 'lessons'>) {
  const started = new Set(Object.keys(lessons).map((id) => id.split('.')[0]));
  const last = refs.findLastIndex(({ id }) => started.has(id));
  return refs.slice(0, last + 2);
}

export interface OpenUnit {
  ref: UnitRef;
  unit: Unit;
}

export function useUnits(refs: readonly UnitRef[]): OpenUnit[] {
  return useSuspenseQueries({
    queries: refs.map(unitQuery),
    combine: (results) =>
      results.flatMap(({ data }, index) => {
        const ref = refs[index];
        return ref ? [{ ref, unit: data }] : [];
      }),
  });
}
