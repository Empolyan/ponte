import {
  BLANK_PATTERN,
  expandVariants,
  gradeExercise,
  isSupportedExercise,
  type CourseLanguages,
  type Exercise,
  type ExerciseResponse,
  type SupportedExercise,
  type VocabItem,
} from '@ponte/core';
import { exerciseTexts } from './exercise-texts.ts';
import type { Known } from './known.ts';
import { normalise, tokenize } from './text.ts';

type Report = (file: string, message: string) => void;

const fill = (template: string, values: readonly string[]) =>
  template.replace(BLANK_PATTERN, (_match, number: string) => values[Number(number) - 1] ?? '');

/**
 * O motor da app tem de dar «certo» a tudo o que o exercício diz que está certo, e «errado» às
 * alternativas erradas. É a última barreira contra uma resposta certa dada como errada.
 */
export function checkGrading(
  file: string,
  exercise: Exercise,
  languages: CourseLanguages,
  report: Report,
) {
  if (!isSupportedExercise(exercise)) return;
  const expectResult = (
    response: ExerciseResponse,
    isRight: boolean,
    what: string,
    graded: SupportedExercise = exercise,
  ) => {
    const { result } = gradeExercise(graded, response, languages);
    if ((result === 'correct') === isRight && (isRight || result === 'wrong')) return;
    report(
      file,
      `${exercise.id}: a app daria ${result === 'correct' ? 'certo' : result === 'almost' ? 'quase certo' : 'errado'} ` +
        `a "${what}", que está em ${isRight ? 'respostas certas' : 'alternativas erradas'}`,
    );
  };

  // O motor fica com a resposta aceite mais próxima. Por isso, cada uma só tem de passar contra si
  // própria: juntar as outras não a tornava errada, e o tempo crescia com o quadrado das variantes.
  switch (exercise.type) {
    case 'multipleChoice':
    case 'chooseForm':
      for (const { id, text, correct } of exercise.options) {
        expectResult({ type: exercise.type, option: id }, correct, text);
      }
      break;
    case 'translation':
      for (const text of exercise.answers.flatMap(expandVariants)) {
        const alone = { ...exercise, answers: [text] };
        expectResult({ type: 'translation', text }, true, text, alone);
      }
      break;
    case 'dictation':
      for (const text of [
        exercise.phrase.target,
        ...exercise.alternatives.flatMap(expandVariants),
      ]) {
        const alone = {
          ...exercise,
          phrase: { ...exercise.phrase, target: text },
          alternatives: [],
        };
        expectResult({ type: 'dictation', text }, true, text, alone);
      }
      break;
    case 'speaking':
      for (const text of [
        exercise.phrase.target,
        ...exercise.alternatives.flatMap(expandVariants),
      ]) {
        const alone = {
          ...exercise,
          phrase: { ...exercise.phrase, target: text },
          alternatives: [],
        };
        expectResult({ type: 'speaking', transcripts: [text] }, true, text, alone);
      }
      break;
    case 'wordBank':
      for (const pieces of exercise.answers) {
        expectResult({ type: 'wordBank', pieces }, true, pieces.join(' '));
      }
      break;
    case 'fillBlanks':
    case 'inflection': {
      const fields = exercise.type === 'fillBlanks' ? exercise.blanks : exercise.cells;
      const first = fields.map(({ answers }) => answers[0] ?? '');
      fields.forEach(({ answers }, index) => {
        for (const text of answers.flatMap(expandVariants)) {
          expectResult({ type: exercise.type, texts: first.with(index, text) }, true, text);
        }
      });
      break;
    }
    case 'matchPairs':
      expectResult(
        { type: 'matchPairs', matches: exercise.pairs },
        true,
        exercise.pairs.map(({ target }) => target).join(', '),
      );
      break;
    case 'listening': {
      const right = Object.fromEntries(
        exercise.questions.map(({ id, options }) => [
          id,
          options.find(({ correct }) => correct)?.id ?? '',
        ]),
      );
      expectResult({ type: 'listening', options: right }, true, 'todas as respostas certas');
      break;
    }
  }
}

/**
 * Cada palavra em `trains` tem de estar no exercício: a revisão espaçada dá-a como revista, e o aluno
 * nem a tinha visto. Conta a palavra, uma das formas ou, nas expressões, metade das palavras.
 */
export function checkTrainedWords(
  file: string,
  exercise: Exercise,
  items: ReadonlyMap<string, VocabItem>,
  locale: string,
  report: Report,
) {
  const present = new Set(exerciseTexts(exercise).flatMap(({ text }) => tokenize(text, locale)));
  for (const id of exercise.trains.vocab) {
    const item = items.get(id);
    if (!item) continue;
    const isPresent = [item.target, ...Object.values(item.forms)].some((text) => {
      const words = tokenize(text, locale);
      return words.filter((word) => present.has(word)).length * 2 >= words.length;
    });
    if (isPresent) continue;
    report(
      file,
      `${exercise.id}: diz que treina "${item.target}" (${id}), mas a palavra não está no exercício. ` +
        'Tira-a de "trains"',
    );
  }
}

/** Um exercício não pode recusar nem pôr como erradas traduções que o próprio curso dá. */
export function checkAgainstCourse(
  file: string,
  exercise: Exercise,
  known: Known,
  languages: CourseLanguages,
  report: Report,
) {
  const { code } = languages.target;
  const same = (a: string, b: string) => normalise(a, code) === normalise(b, code);

  switch (exercise.type) {
    case 'translation': {
      const isToTarget = exercise.direction === 'sourceToTarget';
      const others = isToTarget
        ? known.targetsOf(exercise.prompt)
        : known.sourcesOf(exercise.prompt);
      for (const { text, where } of others) {
        const { result } = gradeExercise(exercise, { type: 'translation', text }, languages);
        if (result === 'correct') continue;
        report(
          file,
          `${exercise.id}: não aceita "${text}", que ${where} dá como tradução de ` +
            `"${exercise.prompt}". Junta-a a "answers", ou põe contexto no enunciado, entre parênteses`,
        );
      }
      break;
    }
    case 'multipleChoice': {
      const others =
        exercise.promptSide === 'target'
          ? exercise.optionsSide === 'source'
            ? known.sourcesOf(exercise.prompt)
            : []
          : exercise.optionsSide === 'target'
            ? known.targetsOf(exercise.prompt)
            : [];
      for (const option of exercise.options) {
        const other = option.correct
          ? undefined
          : others.find(({ text }) => same(text, option.text));
        if (other) {
          report(
            file,
            `${exercise.id}: a opção "${option.text}" está como errada, mas ${other.where} dá-a ` +
              `como tradução de "${exercise.prompt}"`,
          );
        }
      }
      break;
    }
    case 'chooseForm':
      for (const option of exercise.options) {
        if (option.correct) continue;
        const phrase = fill(exercise.template, [option.text]);
        const other = known.targetsOf(exercise.translation).find(({ text }) => same(text, phrase));
        if (other) {
          report(
            file,
            `${exercise.id}: "${phrase}" está como errada, mas ${other.where} dá-a como tradução ` +
              `de "${exercise.translation}"`,
          );
        }
      }
      break;
    case 'fillBlanks': {
      // Encaixa cada frase conhecida nas lacunas: o que lá cair tem de ser aceite.
      const parts = exercise.template
        .split(BLANK_PATTERN)
        .filter((_part, index) => index % 2 === 0);
      const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`^${parts.map(escape).join('(.+?)')}$`, 'iu');
      for (const { text, where } of known.targetsOf(exercise.translation)) {
        const texts = pattern.exec(text)?.slice(1);
        if (!texts) continue;
        const { result } = gradeExercise(exercise, { type: 'fillBlanks', texts }, languages);
        if (result === 'correct') continue;
        report(
          file,
          `${exercise.id}: não aceita "${texts.join('", "')}" nas lacunas, mas ${where} traduz ` +
            `"${exercise.translation}" por "${text}"`,
        );
      }
      break;
    }
    case 'matchPairs':
      exercise.pairs.forEach(({ source }, index) => {
        const others = known.targetsOf(source);
        exercise.pairs.forEach(({ target }, other) => {
          const entry = other === index ? undefined : others.find(({ text }) => same(text, target));
          if (!entry) return;
          report(
            file,
            `${exercise.id}: "${target}" também serve para "${source}" (${entry.where}). ` +
              'Quem o escolher leva erro: muda um dos pares ou dá mais contexto',
          );
        });
      });
      break;
  }
}
