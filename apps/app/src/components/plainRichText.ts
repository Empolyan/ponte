/** Tira a marcação de `RichText`, para pesquisar e para o título do documento. */
export const plainRichText = (text: string) =>
  text.replace(/\[\[(.+?)\]\]|\*\*(.+?)\*\*|\*(.+?)\*/g, '$1$2$3').replace(/[[\]]/g, '');

/** Partes na língua-alvo: `Um e uma: [[un]], [[o]]` → «un», «o». */
export const targetParts = (text: string) =>
  [...text.matchAll(/\[\[(.+?)\]\]/g)].map(([, part = '']) => part);
