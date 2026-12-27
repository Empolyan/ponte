import { createFileRoute, notFound } from '@tanstack/react-router';
import { unitSequence } from '@ponte/core';
import {
  courseQuery,
  examQuery,
  findUnitRef,
  refsOfForms,
  unitQuery,
} from '../features/course/content.ts';
import { ExamScreen } from '../features/exam/ExamScreen.tsx';
import { LessonScreen } from '../features/lesson/LessonScreen.tsx';

/** Uma lição, a revisão ou o teste de uma unidade, ou o exame de um nível, pelo id. */
export const Route = createFileRoute('/lesson/$lessonId')({
  loader: async ({ context: { queryClient, progress }, params: { lessonId } }) => {
    const { refs, exams } = await queryClient.query(courseQuery);
    const examRef = exams.find(({ id }) => id === lessonId);
    if (examRef) {
      // O exame treina palavras de todas as unidades do nível.
      const own = refs.filter(({ level }) => level === examRef.level);
      const [exam, units] = await Promise.all([
        queryClient.query(examQuery(examRef)),
        Promise.all(
          own.map(async (ref) => ({ ref, unit: await queryClient.query(unitQuery(ref)) })),
        ),
        progress.loadSession(lessonId),
      ]);
      return { exam, units };
    }

    const ref = findUnitRef(refs, lessonId);
    if (!ref) throw notFound();
    // O que vem depois também: abre quando esta começa, e o resumo já o mostra.
    const following = refs[refs.indexOf(ref) + 1];
    const closing = following?.level === ref.level ? undefined : ref.level;
    const [unit] = await Promise.all([
      queryClient.query(unitQuery(ref)),
      following && queryClient.query(unitQuery(following)),
      ...exams
        .filter(({ level }) => level === closing)
        .map((next) => queryClient.query(examQuery(next))),
    ]);
    if (!unitSequence(unit).includes(lessonId)) throw notFound();
    await Promise.all([
      progress.loadSession(lessonId),
      // As palavras antigas que aqui ganham formas podem ser de unidades ainda por abrir.
      ...refsOfForms(refs, unit.newForms).map((old) => queryClient.query(unitQuery(old))),
    ]);
    return { unit };
  },
  component: function LessonRoute() {
    const { lessonId } = Route.useParams();
    const { unit, exam, units } = Route.useLoaderData();
    return exam ? (
      <ExamScreen key={lessonId} exam={exam} units={units} />
    ) : (
      <LessonScreen key={lessonId} unit={unit} lessonId={lessonId} />
    );
  },
});
