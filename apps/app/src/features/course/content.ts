import registryData from '@ponte/content/registry.json';
import {
  coursePath,
  courseSchema,
  examIdOf,
  languageConfigSchema,
  levelExamSchema,
  registrySchema,
  unitSchema,
  type AudioMap,
  type CefrLevel,
  type Course,
  type LevelExam,
  type NewForm,
  type Progress,
  type Unit,
} from '@ponte/core';
import {
  queryOptions,
  useSuspenseQueries,
  useSuspenseQuery,
  type QueryClient,
} from '@tanstack/react-query';
import type { z } from 'zod';
import type { CourseLanguage } from '../../components/courseLanguage.ts';
import { addRecordings } from '../speech/recordings.ts';

type Files<T = unknown> = Record<string, () => Promise<T>>;

// Cada ficheiro é um pedaço próprio da app: só se carrega quando é preciso, e o service worker
// guarda-os todos, por isso também existem sem internet. `#content` está em `vite.config.ts`.
const contentFiles: Files = {
  ...import.meta.glob<unknown>('#content/languages/*.json', { import: 'default' }),
  ...import.meta.glob<unknown>('#content/courses/*/*/course.json', { import: 'default' }),
};
// A unidade inteira vem num só ficheiro, validada na compilação (`wholeUnit`, em `vite.config.ts`).
const unitFiles: Files<Unit> = import.meta.glob<Unit>('#content/courses/*/*/*/unit-*/unit.json', {
  import: 'default',
  query: '?whole',
});
const unitTitleFiles: Files = import.meta.glob<unknown>('#content/courses/*/*/*/unit-*/unit.json', {
  import: 'default',
});
const examFiles: Files = import.meta.glob<unknown>('#content/courses/*/*/*/exam.json', {
  import: 'default',
});

// Que ficheiro de som corresponde a cada texto. Um nível novo pode ainda não os ter.
const audioFiles: Files<AudioMap> = import.meta.glob<AudioMap>(
  ['#content/courses/*/*/*/unit-*/audio.json', '#content/courses/*/*/*/exam-audio.json'],
  { import: 'default' },
);

const findFile = <T>(files: Files<T>, path: string) =>
  Object.entries(files).find(([file]) => file.endsWith(`/${path}`))?.[1];

function loadFile<T>(files: Files<T>, path: string) {
  const load = findFile(files, path);
  if (!load) throw new Error(`Content not found: ${path}`);
  return load();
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

/** Exame de um nível, antes de ser carregado. */
export interface ExamRef {
  /** `a1.exam` */
  id: string;
  level: CefrLevel;
}

const examPath = (level: CefrLevel) =>
  `${coursePath(activeCourse)}/${level.toLowerCase()}/exam.json`;

/** Exames prontos. Enquanto faltarem unidades num nível, o exame dele ainda não existe para a app. */
export const examRefs = (
  { levels }: Course,
  hasFile = (level: CefrLevel) => findFile(examFiles, examPath(level)) !== undefined,
): ExamRef[] =>
  levels
    .filter(({ hasExam, units, plannedUnits }) => hasExam && units.length === plannedUnits)
    .filter(({ level }) => hasFile(level))
    .map(({ level }) => ({ id: examIdOf(level), level }));

export interface CourseData {
  course: Course;
  language: CourseLanguage;
  refs: UnitRef[];
  exams: ExamRef[];
}

async function loadCourse(): Promise<CourseData> {
  const { targetLanguage, sourceLanguage } = activeCourse;
  const [courseData, languageData] = await Promise.all([
    loadFile(contentFiles, `${coursePath(activeCourse)}/course.json`),
    loadFile(contentFiles, `languages/${targetLanguage}.json`),
  ]);
  const course = courseSchema.parse(courseData);
  const target = languageConfigSchema.parse(languageData);
  return {
    course,
    language: { target, source: sourceLanguage },
    refs: unitRefs(course),
    exams: examRefs(course),
  };
}

/** Sem este ficheiro ouve-se a voz do dispositivo: nunca impede de estudar. */
async function loadAudio(path: string) {
  const sounds = await findFile(audioFiles, path)?.().catch(() => undefined);
  if (sounds) addRecordings(sounds);
}

/** Os ficheiros de som de todo o curso, abertos ou não. */
export async function allSoundFiles(): Promise<ReadonlySet<string>> {
  const maps = await Promise.all(Object.values(audioFiles).map((load) => load()));
  return new Set(maps.flatMap((sounds) => Object.values(sounds)));
}

const unitPath = ({ folder }: UnitRef) => `${coursePath(activeCourse)}/${folder}/unit.json`;

async function loadUnit(ref: UnitRef): Promise<Unit> {
  const [unit] = await Promise.all([
    loadFile(unitFiles, unitPath(ref)),
    loadAudio(unitPath(ref).replace(/unit\.json$/, 'audio.json')),
  ]);
  if (unit.id !== ref.id) throw new Error(`Unexpected unit id: ${unit.id}`);
  return unit;
}

async function loadExam({ id, level }: ExamRef): Promise<LevelExam> {
  const [data] = await Promise.all([
    loadFile(examFiles, examPath(level)),
    loadAudio(examPath(level).replace(/exam\.json$/, 'exam-audio.json')),
  ]);
  const exam = levelExamSchema.parse(data);
  if (exam.id !== id) throw new Error(`Unexpected exam id: ${exam.id}`);
  return exam;
}

const unitTitleSchema = unitSchema.pick({ title: true, titleTranslation: true }).strip();
export type UnitTitle = z.infer<typeof unitTitleSchema>;

// O conteúdo vem do próprio dispositivo: não muda e não espera por ligação à internet.
const local = { staleTime: Infinity, gcTime: Infinity, networkMode: 'always' } as const;

export const courseQuery = queryOptions({ queryKey: ['course'], queryFn: loadCourse, ...local });
export const unitQuery = (ref: UnitRef) =>
  queryOptions({ queryKey: ['unit', ref.id], queryFn: () => loadUnit(ref), ...local });

export const examQuery = (ref: ExamRef) =>
  queryOptions({ queryKey: ['exam', ref.id], queryFn: () => loadExam(ref), ...local });

/** Só o título, de um ficheiro pequeno: chega para mostrar uma unidade que ainda não abriu. */
export const unitTitleQuery = (ref: UnitRef) =>
  queryOptions({
    queryKey: ['unit-title', ref.id],
    queryFn: async () => unitTitleSchema.parse(await loadFile(unitTitleFiles, unitPath(ref))),
    ...local,
  });

export const useCourse = () => useSuspenseQuery(courseQuery).data;

/** Unidade a que pertence um id do curso: `a1-u01.l1` → `a1-u01`. */
export const findUnitRef = (refs: readonly UnitRef[], id: string) =>
  refs.find((ref) => ref.id === id.split('.')[0]);

/** Unidades que ensinaram as palavras a que uma unidade junta formas novas. */
export const refsOfForms = (
  refs: readonly UnitRef[],
  newForms: readonly Pick<NewForm, 'item'>[],
): UnitRef[] => [...new Set(newForms.flatMap(({ item }) => findUnitRef(refs, item) ?? []))];

type Lessons = Pick<Progress, 'lessons'>;

/** Posição da última unidade já começada, ou -1. */
function lastStarted(refs: readonly UnitRef[], { lessons }: Lessons) {
  const started = new Set(Object.keys(lessons).map((id) => id.split('.')[0]));
  return refs.findLastIndex(({ id }) => started.has(id));
}
const lastOfLevel = (refs: readonly UnitRef[], level: CefrLevel) =>
  refs.findLastIndex((ref) => ref.level === level);

/** Já começou alguma unidade de um nível a seguir a este? */
export const hasMovedOn = (refs: readonly UnitRef[], level: CefrLevel, progress: Lessons) =>
  lastStarted(refs, progress) > lastOfLevel(refs, level);

/** Unidades já começadas e a que vem a seguir: só estas é que a app precisa de carregar. */
export const openUnitRefs = (refs: readonly UnitRef[], progress: Lessons) =>
  refs.slice(0, lastStarted(refs, progress) + 2);

/** O exame vem a seguir à última unidade do nível: carrega-se quando ela começa. */
export const openExamRefs = ({ refs, exams }: CourseData, progress: Lessons) =>
  exams.filter(
    ({ id, level }) =>
      progress.lessons[id] !== undefined || lastStarted(refs, progress) >= lastOfLevel(refs, level),
  );

/** Carrega tudo o que está aberto, para nenhum ecrã ficar à espera. Devolve as unidades. */
export async function loadOpen(client: QueryClient, course: CourseData, progress: Lessons) {
  const [units] = await Promise.all([
    Promise.all(openUnitRefs(course.refs, progress).map((ref) => client.query(unitQuery(ref)))),
    Promise.all(openExamRefs(course, progress).map((ref) => client.query(examQuery(ref)))),
  ]);
  return units;
}

/** As outras unidades prontas dos mesmos níveis, que ainda não abriram. */
export function closedUnitRefs(refs: readonly UnitRef[], progress: Lessons) {
  const open = openUnitRefs(refs, progress);
  const levels = new Set(open.map(({ level }) => level));
  return refs.slice(open.length).filter(({ level }) => levels.has(level));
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

/** Exames já carregados, pelo id. */
export function useExams(refs: readonly ExamRef[]): ReadonlyMap<string, LevelExam> {
  return useSuspenseQueries({
    queries: refs.map(examQuery),
    combine: (results) => new Map(results.map(({ data }) => [data.id, data])),
  });
}

export interface ClosedUnit extends UnitTitle {
  ref: UnitRef;
}

export function useUnitTitles(refs: readonly UnitRef[]): ClosedUnit[] {
  return useSuspenseQueries({
    queries: refs.map(unitTitleQuery),
    combine: (results) =>
      results.flatMap(({ data }, index) => {
        const ref = refs[index];
        return ref ? [{ ref, ...data }] : [];
      }),
  });
}
