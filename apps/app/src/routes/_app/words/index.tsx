import { cefrLevelSchema } from '@ponte/core';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { WORD_STATES } from '../../../features/words/labels.ts';
import { WordsScreen } from '../../../features/words/WordsScreen.tsx';

/** A pesquisa fica no endereço: ao voltar de uma ficha, a lista está como estava. */
const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  level: cefrLevelSchema.optional().catch(undefined),
  unit: z.int().optional().catch(undefined),
  state: z.enum(WORD_STATES).optional().catch(undefined),
});

export const Route = createFileRoute('/_app/words/')({
  validateSearch: searchSchema,
  component: function WordsRoute() {
    return <WordsScreen filters={Route.useSearch()} />;
  },
});
