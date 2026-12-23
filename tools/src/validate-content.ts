import { fileURLToPath } from 'node:url';
import { validateContent } from './content/validate.ts';

const issues = validateContent(fileURLToPath(new URL('../../packages/content', import.meta.url)));

for (const { file, message } of issues) console.error(`✗ ${file}\n    ${message}`);
if (issues.length > 0) {
  console.error(`\n${issues.length} problema(s) no conteúdo.`);
  process.exitCode = 1;
} else {
  console.log('✓ Conteúdo válido.');
}
