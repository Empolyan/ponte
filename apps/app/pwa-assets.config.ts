import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

const background = '#1d4e5f';

export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background } },
    apple: { ...minimal2023Preset.apple, padding: 0.1, resizeOptions: { background } },
  },
  images: ['public/icon.svg'],
});
