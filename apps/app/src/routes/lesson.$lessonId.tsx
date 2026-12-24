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
    const unit = await queryClient.query(unitQuery(ref));
    if (!unitSequence(unit).includes(lessonId)) throw notFound();
    await progress.loadSession(lessonId);
    return unit;
  },
  component: function LessonRoute() {
    const { lessonId } = Route.useParams();
    return <LessonScreen key={lessonId} unit={Route.useLoaderData()} lessonId={lessonId} />;
  },
});
