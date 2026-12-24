import { createFileRoute, notFound } from '@tanstack/react-router';
import { courseQuery, findUnitRef, unitQuery } from '../../../features/course/content.ts';
import { WordScreen } from '../../../features/words/WordScreen.tsx';

export const Route = createFileRoute('/_app/words/$wordId')({
  loader: async ({ context: { queryClient }, params: { wordId } }) => {
    const { refs } = await queryClient.query(courseQuery);
    const ref = findUnitRef(refs, wordId);
    const unit = ref && (await queryClient.query(unitQuery(ref)));
    const item = unit?.vocab.find(({ id }) => id === wordId);
    if (!ref || !item) throw notFound();
    return { item, unitNumber: ref.number };
  },
  component: function WordRoute() {
    return <WordScreen {...Route.useLoaderData()} />;
  },
});
