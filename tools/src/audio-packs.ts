import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { audioMapSchema } from '@ponte/core';
import { z } from 'zod';
import { tarOf } from './audio/tar.ts';

/**
 * Os sons não vão para o repositório (ADR-026): cada nível é um pacote numa Release do GitHub.
 *
 * - `pack <pasta do nível>` junta os sons do nível em `.audio/packs/` e escreve `audio-pack.json`.
 * - `fetch` descarrega os pacotes de todos os níveis. O CI fá-lo antes de compilar a app.
 */
const RELEASES = 'https://github.com/Empolyan/ponte/releases/download';

const packSchema = z.strictObject({
  /** Também é o nome da Release. */
  name: z.string().regex(/^audio-[a-z0-9-]+$/),
  /** Um pacote diferente do que foi verificado aqui nunca entra na app. */
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

const root = fileURLToPath(new URL('../..', import.meta.url));
const courses = join(root, 'packages/content/courses');
const sounds = join(root, '.audio/out');
const packs = join(root, '.audio/packs');

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

/** Os ficheiros de que um nível precisa, pelos mapas de cada unidade e do exame. */
const filesOf = (level: string) => {
  const maps = globSync(['unit-*/audio.json', 'exam-audio.json'], { cwd: level });
  const files = maps.flatMap((map) => Object.values(audioMapSchema.parse(read(join(level, map)))));
  return [...new Set(files)].sort();
};
const missingIn = (level: string) =>
  filesOf(level).filter((file) => !existsSync(join(sounds, file)));

function pack(level: string) {
  const missing = missingIn(level);
  if (missing.length > 0) throw new Error(`faltam ${missing.length} sons: corre primeiro o audio`);
  const files = filesOf(level);
  const data = tarOf(files.map((name) => ({ name, data: readFileSync(join(sounds, name)) })));
  const hash = sha256(data);
  const [target = '', , folder = ''] = level.slice(courses.length + 1).split(/[\\/]/);
  const name = `audio-${target}-${folder}-${hash.slice(0, 8)}`;
  mkdirSync(packs, { recursive: true });
  writeFileSync(join(packs, `${name}.tar`), data);
  const info = JSON.stringify({ name, sha256: hash }, null, 2);
  writeFileSync(join(level, 'audio-pack.json'), `${info}\n`);
  console.log(`✓ .audio/packs/${name}.tar: ${files.length} sons.`);
}

/** Com caminhos relativos: o `tar` do Git lê `C:` como o nome de outro computador. */
function unpack(name: string) {
  const { status } = spawnSync('tar', ['-xf', `../packs/${name}.tar`], {
    cwd: sounds,
    stdio: 'inherit',
  });
  if (status !== 0) throw new Error('o tar falhou');
}

async function fetchPacks() {
  mkdirSync(sounds, { recursive: true });
  mkdirSync(packs, { recursive: true });
  for (const map of globSync('*/*/*/{unit-*/audio,exam-audio}.json', { cwd: courses })) {
    const level = join(courses, ...map.split(/[\\/]/).slice(0, 3));
    if (!existsSync(join(level, 'audio-pack.json'))) {
      throw new Error(`${level.slice(courses.length + 1)} tem sons por publicar: corre audio:pack`);
    }
  }
  for (const file of globSync('*/*/*/audio-pack.json', { cwd: courses })) {
    const level = join(courses, dirname(file));
    const { name, sha256: expected } = packSchema.parse(read(join(courses, file)));
    if (missingIn(level).length === 0) {
      console.log(`✓ ${name}: já cá está.`);
      continue;
    }
    const response = await fetch(`${RELEASES}/${name}/${name}.tar`);
    if (!response.ok) throw new Error(`${name}: o GitHub respondeu ${response.status}`);
    const data = new Uint8Array(await response.arrayBuffer());
    if (sha256(data) !== expected) throw new Error(`${name}: não é o pacote esperado`);
    writeFileSync(join(packs, `${name}.tar`), data);
    unpack(name);
    const missing = missingIn(level).length;
    if (missing > 0) throw new Error(`${name}: faltam ${missing} sons no pacote`);
    console.log(`✓ ${name}: descarregado.`);
  }
}

const [command, level] = process.argv.slice(2);
if (command === 'pack' && level) pack(resolve(process.env.INIT_CWD ?? process.cwd(), level));
else if (command === 'fetch') await fetchPacks();
else {
  console.error('Usa `pnpm audio:pack packages/content/courses/…/a1` ou `pnpm audio:fetch`.');
  process.exitCode = 1;
}
