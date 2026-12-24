import { SystemBars, SystemBarsStyle } from '@capacitor/core';

/** Os ícones das barras do sistema seguem o tema da app, que pode ser diferente do do telemóvel. */
export function syncSystemBars() {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
  const update = () => {
    const forced = document.documentElement.dataset.theme;
    const isDark = forced ? forced === 'dark' : prefersDark.matches;
    void SystemBars.setStyle({ style: isDark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
  };
  new MutationObserver(update).observe(document.documentElement, {
    attributeFilter: ['data-theme'],
  });
  prefersDark.addEventListener('change', update);
  update();
}
