import { createFileRoute, notFound } from '@tanstack/react-router';
import { unitSequence } from '@ponte/core';
import { courseQuery, findUnitRef, unitQuery } from '../features/course/content.ts';
import { LessonScreen } from '../features/lesson/LessonScreen.tsx';

/** Uma lição, a revisão ou o teste de uma unidade, pelo id. */
export const Route = createFileRoute('/lesson/$lessonId')({
  loader: async ({ context: { queryClient, progress }, params: { lessonId } }) => {
    const { refs } = await queryClient.query(courseQuery);
    const ref = findUnitRef(refs, lessonId);
    if (!ref) throw notFound();
    // A unidade seguinte também: abre quando esta começa, e o resumo já a mostra.
    const following = refs.slice(refs.indexOf(ref) + 1, refs.indexOf(ref) + 2);
    const [unit] = await Promise.all([
      queryClient.query(unitQuery(ref)),
      ...following.map((next) => queryClient.query(unitQuery(next))),
    ]);
    if (!unitSequence(unit).includes(lessonId)) throw notFound();
    await progress.loadSession(lessonId);
    return unit;
  },
  component: function LessonRoute() {
    const { lessonId } = Route.useParams();
    return <LessonScreen key={lessonId} unit={Route.useLoaderData()} lessonId={lessonId} />;
  },
});
