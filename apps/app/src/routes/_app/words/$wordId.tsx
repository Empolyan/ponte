import { createFileRoute, notFound } from '@tanstack/react-router';
import { demoQuery } from '../../../features/demo/content.ts';
import { WordScreen } from '../../../features/words/WordScreen.tsx';

export const Route = createFileRoute('/_app/words/$wordId')({
  loader: async ({ context, params }) => {
    const { demo } = await context.queryClient.query({ ...demoQuery, staleTime: 'static' });
    const word = demo.vocab.find(({ item }) => item.id === params.wordId);
    if (!word) throw notFound();
    return word;
  },
  component: function WordRoute() {
    return <WordScreen word={Route.useLoaderData()} />;
  },
});
