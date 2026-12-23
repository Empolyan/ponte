import { createFileRoute, notFound } from '@tanstack/react-router';
import { demoQuery } from '../../../features/demo/content.ts';
import { GrammarNoteScreen } from '../../../features/grammar/GrammarNoteScreen.tsx';

export const Route = createFileRoute('/_app/grammar/$noteId')({
  loader: async ({ context, params }) => {
    const { demo } = await context.queryClient.query({ ...demoQuery, staleTime: 'static' });
    const entry = demo.grammar.find(({ note }) => note.id === params.noteId);
    if (!entry) throw notFound();
    return entry;
  },
  component: function GrammarNoteRoute() {
    return <GrammarNoteScreen entry={Route.useLoaderData()} />;
  },
});
