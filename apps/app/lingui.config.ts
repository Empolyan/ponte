import { defineConfig } from '@lingui/cli';
import { formatter } from '@lingui/format-po';

export default defineConfig({
  sourceLocale: 'pt-PT',
  // Ordem igual em todos os sistemas, para o CI poder comparar o catálogo.
  orderBy: 'messageId',
  locales: ['pt-PT'],
  catalogs: [
    {
      path: '<rootDir>/../../packages/ui-locales/locales/{locale}/messages',
      include: ['<rootDir>/src'],
    },
  ],
  format: formatter({ origins: false }),
});
