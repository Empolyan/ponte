import { i18n } from '@lingui/core';

/** Línguas da interface disponíveis. Uma nova = pasta em `packages/ui-locales/locales` + linha aqui. */
const catalogs = {
  'pt-PT': () => import('@ponte/ui-locales/pt-PT/messages.po'),
};
export type UiLocale = keyof typeof catalogs;
export const DEFAULT_LOCALE: UiLocale = 'pt-PT';

export async function activateLocale(locale: UiLocale) {
  const { messages } = await catalogs[locale]();
  i18n.loadAndActivate({ locale, messages });
  document.documentElement.lang = locale;
}

/** Nome de uma língua escrito na língua da interface. */
export function languageName(code: string, uiLocale: string): string {
  return new Intl.DisplayNames([uiLocale], { type: 'language' }).of(code) ?? code;
}

/** `pt-PT` → `pt`: para dizer «português» em vez de «português europeu». */
export const baseLanguage = (code: string) => new Intl.Locale(code).language;

export { i18n };
