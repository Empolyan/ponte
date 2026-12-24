/** Converte o ícone da app (`public/icon.svg`) num desenho vetorial do Android. */

/** Lado da área de desenho: deixa a letra dentro da zona segura dos ícones adaptativos. */
const VIEWPORT = 768;

export function androidForeground(svg: string): string {
  const size = Number(/viewBox="0 0 (\d+) \1"/.exec(svg)?.[1]);
  const group = /<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)">/.exec(svg);
  const paths = [...svg.matchAll(/<path fill="(#[0-9a-f]{6})" d="([^"]+)"\/>/g)];
  if (!size || !group || paths.length === 0) {
    throw new Error('icon.svg mudou de estrutura: atualiza tools/src/android/icon.ts');
  }
  const [, x, y, scale = '1'] = group;
  const margin = (VIEWPORT - size) / 2;

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<!-- Gerado a partir de public/icon.svg pelo script android:icons de tools. -->',
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
    '    android:width="108dp"',
    '    android:height="108dp"',
    `    android:viewportWidth="${String(VIEWPORT)}"`,
    `    android:viewportHeight="${String(VIEWPORT)}">`,
    '    <group',
    `        android:translateX="${String(Number(x) + margin)}"`,
    `        android:translateY="${String(Number(y) + margin)}"`,
    `        android:scaleX="${scale}"`,
    `        android:scaleY="${scale}">`,
    ...paths.flatMap(([, fill = '', data = '']) => [
      '        <path',
      `            android:fillColor="${fill}"`,
      `            android:pathData="${data}" />`,
    ]),
    '    </group>',
    '</vector>',
    '',
  ].join('\n');
}
