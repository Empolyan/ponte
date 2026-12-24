import type { createAppRouter } from '../../router.ts';

/** O botão «Voltar» do Android: fecha o que estiver aberto, anda para trás e só sai no Início. */
export function handleBackButton(router: ReturnType<typeof createAppRouter>, exit: () => void) {
  const dialog = document.querySelector('[role="alertdialog"], [role="dialog"]');
  if (dialog) {
    const target = dialog.contains(document.activeElement) ? document.activeElement : dialog;
    target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  } else if (router.state.location.pathname === '/') exit();
  else if (router.history.canGoBack()) router.history.back();
  // Aberta diretamente num ecrã interior: ainda não há para onde voltar.
  else void router.navigate({ to: '/', replace: true });
}
