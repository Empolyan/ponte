import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const literalText =
  'Texto visível não pode estar no código: usa um id do Lingui e o catálogo em packages/ui-locales.';

export default defineConfig([
  globalIgnores([
    '**/dist/',
    '**/node_modules/',
    '**/playwright-report/',
    '**/test-results/',
    '**/*.gen.ts',
    '**/dist-android/',
    'apps/app/android/',
    '.claude/',
  ]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['*.js', '*.ts'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // O TanStack Router usa `throw redirect()` / `throw notFound()`.
      '@typescript-eslint/only-throw-error': 'off',
    },
  },
  {
    files: ['apps/app/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/app/src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'JSXText[value=/[A-Za-zÀ-ɏ]/]', message: literalText },
        {
          selector:
            'JSXAttribute[name.name=/^(aria-label|aria-description|alt|title|placeholder|label)$/] > Literal[value=/[A-Za-zÀ-ɏ]/]',
          message: literalText,
        },
      ],
    },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
]);
