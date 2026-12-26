import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { exerciseSchema } from '@ponte/core';
import { z } from 'zod';
import { listAnswers } from './content/answers.ts';

// O pnpm corre isto a partir de `tools`; a pasta da unidade vem de onde a pessoa está.
const [folder] = process.argv.slice(2);
if (folder) {
  const file = resolve(process.env.INIT_CWD ?? process.cwd(), folder, 'exercises.json');
  const exercises = z.array(exerciseSchema).parse(JSON.parse(readFileSync(file, 'utf8')));
  console.log(listAnswers(exercises));
} else {
  console.error('Indica a pasta da unidade: pnpm answers packages/content/courses/…/unit-01');
  process.exitCode = 1;
}
