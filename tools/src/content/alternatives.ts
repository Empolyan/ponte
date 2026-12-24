import type { Exercise, Unit } from '@ponte/core';
import { normalise } from './text.ts';

type Report = (file: string, message: string) => void;

/** Alternativas erradas que, sem maiúsculas, espaços e pontuação, são iguais a uma certa. */
export function checkWrongOptions(
  file: string,
  exercise: Exercise,
  locale: string,
  report: Report,
) {
  const lists =
    exercise.type === 'multipleChoice' || exercise.type === 'chooseForm'
      ? [{ id: exercise.id, options: exercise.options }]
      : exercise.type === 'listening' || exercise.type === 'reading'
        ? exercise.questions.map((q) => ({ id: `${exercise.id} (${q.id})`, options: q.options }))
        : [];
  // Se só houver pontuação, compara-se o texto tal como está.
  const key = (text: string) => normalise(text, locale) || text;
  for (const { id, options } of lists) {
    const right = new Set(options.filter((o) => o.correct).map((o) => key(o.text)));
    for (const option of options) {
      if (!option.correct && right.has(key(option.text))) {
        report(
          file,
          `${id}: a opção errada "${option.text}" (${option.id}) é igual a uma certa. ` +
            'Muda-a ou marca-a como certa',
        );
      }
    }
  }
}

/** Frases na língua-alvo já conhecidas para cada texto na língua de origem. */
export type Translations = Map<string, Set<string>>;

export function addTranslations(known: Translations, unit: Unit, locale: string) {
  const add = (source: string, target: string) => {
    const key = normalise(source, locale);
    const targets = known.get(key) ?? new Set<string>();
    known.set(key, targets.add(target));
  };
  for (const item of unit.vocab) {
    for (const example of item.examples) add(example.source, example.target);
  }
  for (const note of unit.grammar) {
    for (const example of note.examples) add(example.source, example.target);
  }
  for (const dialogue of unit.dialogues) {
    for (const line of dialogue.lines) add(line.source, line.target);
  }
  for (const exercise of unit.exercises) {
    if (exercise.type === 'translation' && exercise.direction === 'sourceToTarget') {
      for (const answer of exercise.answers) add(exercise.prompt, answer);
    }
    if (exercise.type === 'dictation' || exercise.type === 'speaking') {
      add(exercise.phrase.source, exercise.phrase.target);
    }
  }
}

/** Indica se as peças do banco, cada uma usada no máximo uma vez, formam a frase. */
function canForm(phrase: string, pieces: readonly string[]): boolean {
  if (phrase === '') return true;
  return pieces.some(
    (piece, index) =>
      piece !== '' &&
      (phrase === piece || phrase.startsWith(`${piece} `)) &&
      canForm(phrase.slice(piece.length + 1), pieces.toSpliced(index, 1)),
  );
}

/**
 * Banco de palavras: as peças não podem formar uma resposta certa que não esteja na lista.
 * Só se consegue verificar contra as traduções que o curso já tem para o mesmo texto.
 */
export function checkWordBank(
  file: string,
  exercise: Exercise,
  known: Translations,
  locale: string,
  report: Report,
) {
  if (exercise.type !== 'wordBank') return;
  const pieces = exercise.bank.map((piece) => normalise(piece, locale));
  const spellings = new Map<string, string>();
  exercise.bank.forEach((piece, index) => {
    const key = pieces[index] ?? '';
    const other = spellings.get(key);
    if (key !== '' && other !== undefined && other !== piece) {
      report(
        file,
        `${exercise.id}: as peças "${other}" e "${piece}" só diferem em maiúsculas ou ` +
          'pontuação. Usa uma só grafia',
      );
    }
    spellings.set(key, piece);
  });

  const [main = []] = exercise.answers;
  if (normalise(exercise.sentence, locale) !== normalise(main.join(' '), locale)) {
    report(
      file,
      `${exercise.id}: sentence é "${exercise.sentence}", mas tem de ter as palavras da ` +
        `primeira resposta: "${main.join(' ')}"`,
    );
  }

  const listed = new Set(exercise.answers.map((answer) => normalise(answer.join(' '), locale)));
  for (const target of known.get(normalise(exercise.prompt, locale)) ?? []) {
    const phrase = normalise(target, locale);
    if (!listed.has(phrase) && canForm(phrase, pieces)) {
      report(
        file,
        `${exercise.id}: as peças também formam "${target}", que o curso aceita para ` +
          `"${exercise.prompt}". Junta essa resposta a "answers" ou tira a peça que sobra`,
      );
    }
  }
}
