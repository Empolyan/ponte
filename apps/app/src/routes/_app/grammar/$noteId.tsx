import { createFileRoute, notFound } from '@tanstack/react-router';
import { courseQuery, findUnitRef, unitQuery } from '../../../features/course/content.ts';
import { GrammarNoteScreen } from '../../../features/grammar/GrammarNoteScreen.tsx';

export const Route = createFileRoute('/_app/grammar/$noteId')({
  loader: async ({ context: { queryClient }, params: { noteId } }) => {
    const { refs } = await queryClient.query(courseQuery);
    const ref = findUnitRef(refs, noteId);
    const unit = ref && (await queryClient.query(unitQuery(ref)));
    const note = unit?.grammar.find(({ id }) => id === noteId);
    if (!ref || !note) throw notFound();
    return { note, unitNumber: ref.number };
  },
  component: function GrammarNoteRoute() {
    return <GrammarNoteScreen {...Route.useLoaderData()} />;
  },
});
