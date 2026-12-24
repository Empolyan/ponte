export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

const THEME_COPY = 'ponte-theme';

/** Aplica o tema à página e à barra do sistema. Guardar a escolha cabe a quem chama. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.dataset.theme = theme;

  try {
    // Cópia só para o arranque: o `index.html` lê-a antes do primeiro desenho, porque o IndexedDB
    // responde tarde demais. A escolha verdadeira está nas preferências.
    localStorage.setItem(THEME_COPY, theme);
  } catch {
    // Armazenamento bloqueado: o tema aplica-se um instante mais tarde.
  }

  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = meta.dataset.scheme ?? 'light';
    if (theme === 'system') meta.media = `(prefers-color-scheme: ${scheme})`;
    else meta.media = scheme === theme ? 'all' : 'not all';
  }
}
