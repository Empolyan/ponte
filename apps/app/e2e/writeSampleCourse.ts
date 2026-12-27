import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { courseSchema } from '@ponte/core';
import { NEXT_LEVEL_UNIT, SAMPLE_UNITS, sampleExam } from './sampleCourse.ts';

// Escreve o curso de exemplo para `vite build --mode e2e`. A pasta `dist` nunca vai para o repositório.
const from = join(import.meta.dirname, '../../../packages/content');
const to = join(import.meta.dirname, 'dist/content');
const course = 'courses/ro/pt-PT';

rmSync(to, { recursive: true, force: true });
cpSync(join(from, 'languages'), join(to, 'languages'), { recursive: true });
for (const unit of SAMPLE_UNITS) {
  // Sem os sons gravados: é aqui que se testa a voz do dispositivo.
  cpSync(join(from, course, 'a1', unit), join(to, course, 'a1', unit), {
    recursive: true,
    filter: (path) => !path.endsWith('audio.json'),
  });
}

// A primeira unidade do A2 é a terceira do A1 com outros ids.
const oldId = NEXT_LEVEL_UNIT.replace('unit-', 'a1-u');
const nextLevel = join(to, course, 'a2/unit-01');
mkdirSync(nextLevel, { recursive: true });
for (const part of ['unit', 'vocab', 'grammar', 'dialogues', 'exercises', 'lessons']) {
  const text = readFileSync(join(from, course, 'a1', NEXT_LEVEL_UNIT, `${part}.json`), 'utf8');
  writeFileSync(join(nextLevel, `${part}.json`), text.replaceAll(oldId, 'a2-u01'));
}

const real = courseSchema.parse(
  JSON.parse(readFileSync(join(from, course, 'course.json'), 'utf8')),
);
const levels = real.levels.map((level) => {
  if (level.level === 'A1') {
    return { ...level, units: SAMPLE_UNITS, plannedUnits: SAMPLE_UNITS.length, hasExam: true };
  }
  return level.level === 'A2' ? { ...level, units: ['unit-01'] } : level;
});
writeFileSync(join(to, course, 'course.json'), JSON.stringify({ ...real, levels }));
writeFileSync(join(to, course, 'a1/exam.json'), JSON.stringify(sampleExam));
