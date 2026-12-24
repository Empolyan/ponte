import { demoSchema } from '@ponte/core';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';

/** Dados de exemplo (ADR-009): só para o catálogo de componentes, em `/design`. */
export const demoQuery = queryOptions({
  queryKey: ['demo'],
  queryFn: async () => {
    const { default: data } = await import('@ponte/content/demo/ro/pt-PT.json');
    return demoSchema.parse(data);
  },
  staleTime: Infinity,
  networkMode: 'always',
});

export const useDemo = () => useSuspenseQuery(demoQuery).data;
