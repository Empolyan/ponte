import { copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { lingui } from '@lingui/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import manifest from '../../packages/ui-locales/locales/pt-PT/manifest.json' with { type: 'json' };
import packageJson from './package.json' with { type: 'json' };

/** O GitHub Pages serve 404.html em rotas internas; assim a app abre na página certa. */
const spaFallback = (): Plugin => ({
  name: 'ponte:spa-fallback',
  apply: 'build',
  writeBundle({ dir }) {
    if (dir) copyFileSync(join(dir, 'index.html'), join(dir, '404.html'));
  },
});

/**
 * `--mode e2e`: a mesma app com o curso pequeno que `e2e/writeSampleCourse.ts` escreve. Só para os testes no
 * browser: nada daí entra na app publicada.
 */
const SAMPLE = join(import.meta.dirname, 'e2e/dist');
const outDirs: Partial<Record<string, string>> = {
  android: 'dist-android',
  e2e: join(SAMPLE, 'app'),
};

/** `vite build --mode android`: a app vai dentro do APK, servida na raiz e sem service worker. */
export default defineConfig(({ mode }) => ({
  base:
    mode === 'android'
      ? '/'
      : (loadEnv(mode, join(import.meta.dirname, '../..')).VITE_BASE_PATH ?? '/ponte/'),
  build: { outDir: outDirs[mode] ?? 'dist' },
  resolve: {
    alias: {
      '#content':
        mode === 'e2e'
          ? join(SAMPLE, 'content')
          : join(import.meta.dirname, '../../packages/content'),
    },
  },
  envDir: '../..',
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    lingui({ cwd: import.meta.dirname }),
    tailwindcss(),
    VitePWA({
      // No APK quem atualiza a app é um APK novo: sem service worker nem aviso de versão nova.
      disable: mode === 'android',
      // "prompt": nunca recarrega a app a meio de uma lição.
      registerType: 'prompt',
      manifest: {
        ...manifest,
        lang: 'pt-PT',
        display: 'standalone',
        background_color: '#f3f5f6',
        theme_color: '#f3f5f6',
        categories: ['education'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,json,svg,png,ico,woff2}'],
        globIgnores: ['404.html'],
      },
    }),
    spaFallback(),
  ],
  test: {
    name: 'app',
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    testTimeout: 20_000,
    alias: {
      'virtual:pwa-register/react': join(import.meta.dirname, 'src/test/pwa-register.ts'),
    },
  },
}));
