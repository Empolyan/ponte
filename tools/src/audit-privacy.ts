import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { scanText } from './privacy/scan.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const git = (...args: string[]) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1024 ** 3 });
const list = (output: string) => output.split('\0').filter(Boolean);

let problems = 0;
const report = (where: string, text: string) => {
  for (const { rule, line, excerpt } of scanText(text)) {
    console.error(`✗ ${where}:${line} — ${rule} (${excerpt})`);
    problems += 1;
  }
};

const files = list(git('ls-files', '-z', '--cached', '--others', '--exclude-standard'));
for (const file of files) {
  if (/(^|\/)\.env(?!\.example$)/.test(file)) {
    console.error(`✗ ${file} — ficheiro .env não pode ser publicado`);
    problems += 1;
  }
  const path = `${root}/${file}`;
  if (existsSync(path)) report(file, readFileSync(path, 'utf8'));
}

// Histórico completo: autores, mensagens e tudo o que alguma vez foi alterado.
const commits = git('rev-list', '--all').split('\n').filter(Boolean);
if (commits.length > 0) report('histórico', git('log', '--all', '-p', '--format=fuller'));

if (problems > 0) {
  console.error(
    `\n${problems} possível(eis) segredo(s) ou dado(s) pessoal(ais). Nada foi enviado.`,
  );
  process.exitCode = 1;
} else {
  console.log(
    `✓ Sem segredos nem dados pessoais: ${files.length} ficheiros, ${commits.length} commits.`,
  );
}
