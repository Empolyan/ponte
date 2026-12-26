import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { lingui } from '@lingui/vite-plugin';
import { unitSchema } from '@ponte/core';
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
 * Só corre código da própria app, e ela não fala com mais nenhum site (ADR-023). O GitHub Pages não deixa
 * escolher cabeçalhos, por isso a regra vai na página. Em desenvolvimento, o Vite precisa de mais.
 */
const contentPolicy = (): Plugin => ({
  name: 'ponte:content-policy',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        ([, code = '']) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
      );
      const policy = [
        "default-src 'self'",
        `script-src 'self' ${inline.join(' ')}`,
        // O React Aria põe estilos na página enquanto corre.
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
      ].join('; ');
      return html.replace(
        '<meta charset="UTF-8" />',
        `$&\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
      );
    },
  },
});

/**
 * `unit.json?whole`: os seis ficheiros da unidade num só (ADR-006), já validados. A app abre todas as
 * unidades começadas ao arrancar, e validá-las aí era o que mais demorava num telemóvel fraco.
 */
const wholeUnit = (): Plugin => ({
  name: 'ponte:whole-unit',
  enforce: 'pre',
  load(id) {
    if (!id.endsWith('/unit.json?whole')) return null;
    const read = (part: string): unknown => {
      const file = join(dirname(id), `${part}.json`);
      this.addWatchFile(file);
      return JSON.parse(readFileSync(file, 'utf8'));
    };
    const parts = ['vocab', 'grammar', 'dialogues', 'exercises', 'lessons'];
    const unit = unitSchema.parse({
      ...(read('unit') as object),
      ...Object.fromEntries(parts.map((part) => [part, read(part)])),
    });
    // O browser lê uma cadeia de JSON mais depressa do que um objeto escrito em JavaScript.
    const text = JSON.stringify(JSON.stringify(unit));
    return { code: `export default JSON.parse(${text})`, moduleType: 'js' };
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
    wholeUnit(),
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
    // No APK, o Capacitor pode ter de pôr um script seu na página.
    mode !== 'android' && contentPolicy(),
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
