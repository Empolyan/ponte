import { createFileRoute, Outlet } from '@tanstack/react-router';
import { AppShell } from '../features/shell/AppShell.tsx';

/** Ecrãs com navegação. */
export const Route = createFileRoute('/_app')({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});
