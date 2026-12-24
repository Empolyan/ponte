import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { androidForeground } from './icon.ts';

const read = (file: string) =>
  readFileSync(new URL(`../../../apps/app/${file}`, import.meta.url), 'utf8');

it('o ícone do Android está atualizado em relação a public/icon.svg', () => {
  expect(read('android/app/src/main/res/drawable/ic_launcher_foreground.xml')).toBe(
    androidForeground(read('public/icon.svg')),
  );
});

it('falha se o icon.svg mudar de estrutura', () => {
  expect(() => androidForeground('<svg viewBox="0 0 512 512"></svg>')).toThrow(/icon\.svg/);
});
