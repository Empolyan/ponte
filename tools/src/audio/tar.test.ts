import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { tarOf } from './tar.ts';

it('o tar do sistema abre o pacote', () => {
  const files = [
    { name: 'a.mp3', data: Buffer.from('som') },
    { name: 'b.mp3', data: Buffer.alloc(512, 7) },
  ];
  const cwd = mkdtempSync(join(tmpdir(), 'ponte-'));
  try {
    writeFileSync(join(cwd, 'x.tar'), tarOf(files));
    expect(spawnSync('tar', ['-xf', 'x.tar'], { cwd }).status).toBe(0);
    for (const { name, data } of files) expect(readFileSync(join(cwd, name))).toEqual(data);
  } finally {
    rmSync(cwd, { recursive: true });
  }
});
