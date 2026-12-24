import { createFileRoute } from '@tanstack/react-router';
import { DesignScreen } from '../../features/design/DesignScreen.tsx';

/** Catálogo de componentes, sem ligação na navegação. Serve para rever e para os testes. */
export const Route = createFileRoute('/_app/design')({ component: DesignScreen });
