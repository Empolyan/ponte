import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { levelExamSchema, unitSchema } from '@ponte/core';
import { z } from 'zod';
import { audioFile, spokenForm, spokenInExam, spokenTexts } from './audio/spoken.ts';

/**
 * Gera em MP3 tudo o que se ouve num nível (unidades e exame), numa só unidade ou nas linhas de um
 * ficheiro `.txt`. O Piper e a voz ficam em `.audio/`, fora do repositório; o que já lá estiver
 * gerado não se repete.
 */
const root = fileURLToPath(new URL('../..', import.meta.url));
const home = join(root, '.audio');
const output = join(home, 'out');
const python = ['Scripts/python.exe', 'bin/python']
  .map((path) => join(home, 'venv', path))
  .find(existsSync);

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

function textsIn(path: string): string[] {
  if (path.endsWith('.txt')) {
    return readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line !== '');
  }
  if (basename(path) === 'exam.json') return spokenInExam(levelExamSchema.parse(read(path)));
  if (!existsSync(join(path, 'unit.json'))) {
    return readdirSync(path)
      .sort()
      .flatMap((name) => textsIn(join(path, name)));
  }
  const parts = ['vocab', 'grammar', 'dialogues', 'exercises', 'lessons'].map(
    (part): [string, unknown] => [part, read(join(path, `${part}.json`))],
  );
  const unit = {
    ...z.looseObject({}).parse(read(join(path, 'unit.json'))),
    ...Object.fromEntries(parts),
  };
  return spokenTexts(unitSchema.parse(unit));
}

function generate(language: string, sources: readonly string[], python: string) {
  const languages = join(root, 'packages/content/languages');
  const { tts } = z
    .looseObject({ tts: z.looseObject({ piperVoice: z.string() }) })
    .parse(read(join(languages, `${language}.json`)));
  const { stress: pronunciation, say } = z
    .strictObject({
      stress: z.record(z.string(), z.string()),
      say: z.record(z.string(), z.string()),
    })
    .parse(read(join(languages, language, 'pronunciation.json')));

  mkdirSync(output, { recursive: true });
  const texts = [...new Set(sources.flatMap(textsIn))];
  const items = texts.map((text) => {
    const spoken = spokenForm(text, say);
    return { text, spoken, file: audioFile(spoken, { voice: tts.piperVoice, pronunciation }) };
  });
  // Dois textos podem dizer-se da mesma maneira («Da» e «Da.»).
  const files = new Map(items.map(({ file, spoken }) => [file, spoken]));
  const missing = [...files].filter(([file]) => !existsSync(join(output, file)));
  if (missing.length > 0) {
    const job = {
      voice: join(home, 'voices', `${tts.piperVoice}.onnx`),
      pronunciation,
      items: missing.map(([file, text]) => ({ text, file: join(output, file) })),
    };
    const { status } = spawnSync(python, [join(root, 'tools/audio/generate.py')], {
      input: JSON.stringify(job),
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    if (status !== 0) throw new Error('o Piper falhou');
  }
  writeFileSync(join(output, 'index.json'), JSON.stringify(items, null, 2));
  console.log(`✓ ${texts.length} textos em ${files.size} sons; ${missing.length} novos.`);
}

const [language, ...sources] = process.argv.slice(2);
if (!language || sources.length === 0) {
  console.error('Indica a língua e o que ler: pnpm audio ro packages/content/courses/…/a1');
  process.exitCode = 1;
} else if (!python) {
  console.error('Falta o Piper em .audio/venv. Ver docs/AUDIO.md.');
  process.exitCode = 1;
} else {
  const from = process.env.INIT_CWD ?? process.cwd();
  generate(
    language,
    sources.map((source) => resolve(from, source)),
    python,
  );
}
