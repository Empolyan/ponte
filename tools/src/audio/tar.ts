const BLOCK = 512;

/**
 * Um `.tar` com os ficheiros dados. Os mesmos sons dão sempre o mesmo pacote, e nele não vai o nome do
 * utilizador nem a data, que o `tar` do sistema guarda.
 */
export function tarOf(files: readonly { name: string; data: Uint8Array }[]): Buffer {
  const blocks = files.flatMap(({ name, data }) => {
    const header = Buffer.alloc(BLOCK);
    const put = (at: number, text: string) => header.write(text, at, 'ascii');
    const octal = (value: number, length: number) => value.toString(8).padStart(length - 1, '0');
    put(0, name);
    put(100, octal(0o644, 8));
    put(108, octal(0, 8));
    put(116, octal(0, 8));
    put(124, octal(data.length, 12));
    put(136, octal(0, 12));
    // A soma conta-se com o próprio campo em espaços.
    put(148, ' '.repeat(8));
    put(156, '0');
    put(257, 'ustar\0' + '00');
    put(
      148,
      `${octal(
        header.reduce((sum, byte) => sum + byte, 0),
        7,
      )}\0 `,
    );
    return [header, data, Buffer.alloc((BLOCK - (data.length % BLOCK)) % BLOCK)];
  });
  return Buffer.concat([...blocks, Buffer.alloc(2 * BLOCK)]);
}
