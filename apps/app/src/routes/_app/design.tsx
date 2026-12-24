import { createFileRoute } from '@tanstack/react-router';
import { demoQuery } from '../../features/design/demo.ts';
import { DesignScreen } from '../../features/design/DesignScreen.tsx';

/** Catálogo de componentes, sem ligação na navegação. Serve para rever e para os testes. */
export const Route = createFileRoute('/_app/design')({
  loader: ({ context }) => context.queryClient.query(demoQuery),
  component: DesignScreen,
});
