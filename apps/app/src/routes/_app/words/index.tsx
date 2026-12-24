import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { WordsScreen } from '../../../features/words/WordsScreen.tsx';

/** A pesquisa fica no endereço: ao voltar de uma ficha, a lista está como estava. */
const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  unit: z.int().optional().catch(undefined),
  state: z.enum(['new', 'learning', 'known']).optional().catch(undefined),
});

export const Route = createFileRoute('/_app/words/')({
  validateSearch: searchSchema,
  component: function WordsRoute() {
    return <WordsScreen filters={Route.useSearch()} />;
  },
});
