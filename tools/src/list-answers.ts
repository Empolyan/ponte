import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { exerciseSchema, levelExamSchema, type Exercise } from '@ponte/core';
import { z } from 'zod';
import { listAnswers } from './content/answers.ts';

// O pnpm corre isto a partir de `tools`; o caminho vem de onde a pessoa está.
const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

function readExercises(path: string): Exercise[] {
  if (!path.endsWith('.json')) {
    return z.array(exerciseSchema).parse(read(resolve(path, 'exercises.json')));
  }
  return levelExamSchema.parse(read(path)).sections.flatMap(({ exercises }) => exercises);
}

const [target] = process.argv.slice(2);
if (target) {
  console.log(listAnswers(readExercises(resolve(process.env.INIT_CWD ?? process.cwd(), target))));
} else {
  console.error(
    'Indica a pasta da unidade ou o exame: pnpm answers packages/content/courses/…/unit-01',
  );
  process.exitCode = 1;
}
