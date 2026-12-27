import { createHash } from 'node:crypto';
import {
  copyFileSync,
  createReadStream,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { lingui } from '@lingui/vite-plugin';
import { audioMapSchema, unitSchema } from '@ponte/core';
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
        // Os sons tocam-se a partir do que está guardado no dispositivo.
        "media-src 'self' blob: data:",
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

const SOUNDS = join(import.meta.dirname, '../../.audio/out');

/**
 * Os sons gravados, em `audio/`. Não estão no repositório: vêm do `pnpm audio` ou do `pnpm audio:fetch`
 * (ADR-026). Sem eles a app compila na mesma e usa a voz do dispositivo.
 */
const recordings = (content: string): Plugin => ({
  name: 'ponte:recordings',
  configureServer({ config, middlewares }) {
    const prefix = `${config.base}audio/`;
    middlewares.use((request, response, next) => {
      const name = request.url?.startsWith(prefix) ? request.url.slice(prefix.length) : '';
      const file = join(SOUNDS, name);
      if (!/^[0-9a-f]{16}\.mp3$/.test(name) || !existsSync(file)) {
        next();
        return;
      }
      response.setHeader('content-type', 'audio/mpeg');
      createReadStream(file).pipe(response);
    });
  },
  writeBundle({ dir }) {
    if (!dir) return;
    const maps = globSync('courses/*/*/*/{unit-*/audio,exam-audio}.json', { cwd: content });
    const files = new Set(
      maps.flatMap((map) => {
        const sounds = audioMapSchema.parse(JSON.parse(readFileSync(join(content, map), 'utf8')));
        return Object.values(sounds);
      }),
    );
    mkdirSync(join(dir, 'audio'), { recursive: true });
    const found = [...files].filter((file) => existsSync(join(SOUNDS, file)));
    for (const file of found) copyFileSync(join(SOUNDS, file), join(dir, 'audio', file));
    if (found.length < files.size) {
      this.warn(`faltam ${files.size - found.length} sons: corre \`pnpm audio:fetch\``);
    }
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

const contentOf = (mode: string) =>
  mode === 'e2e' ? join(SAMPLE, 'content') : join(import.meta.dirname, '../../packages/content');

/** `vite build --mode android`: a app vai dentro do APK, servida na raiz e sem service worker. */
export default defineConfig(({ mode }) => ({
  base:
    mode === 'android'
      ? '/'
      : (loadEnv(mode, join(import.meta.dirname, '../..')).VITE_BASE_PATH ?? '/ponte/'),
  build: { outDir: outDirs[mode] ?? 'dist' },
  resolve: {
    alias: {
      '#content': contentOf(mode),
    },
  },
  envDir: '../..',
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  plugins: [
    wholeUnit(),
    recordings(contentOf(mode)),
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
    // `wholeUnit` junta seis ficheiros e o esquema: a cache só olhava para um e dava conteúdo antigo.
    fsModuleCache: false,
    alias: {
      'virtual:pwa-register/react': join(import.meta.dirname, 'src/test/pwa-register.ts'),
    },
  },
}));
