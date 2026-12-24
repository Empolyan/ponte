import { readFileSync, writeFileSync } from 'node:fs';
import { androidForeground } from './android/icon.ts';

const app = new URL('../../apps/app/', import.meta.url);
writeFileSync(
  new URL('android/app/src/main/res/drawable/ic_launcher_foreground.xml', app),
  androidForeground(readFileSync(new URL('public/icon.svg', app), 'utf8')),
);
console.log('✓ Ícone do Android atualizado.');
