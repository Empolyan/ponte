import type { Exercise, GrammarNote, NewForm, Unit, VocabItem } from '@ponte/core';
import { exerciseTexts } from './exercise-texts.ts';
import { isVariant, targetParts, tokenize } from './text.ts';

type Report = (file: string, message: string) => void;

/** Onde está o texto, para a mensagem de erro. */
export interface Place {
  file: string;
  id: string;
}

interface Extra {
  text: string;
  file: string;
  words: string[];
  used: boolean;
}

/**
 * Cobertura de palavras: acompanha o que já foi ensinado, pela ordem do curso, e recusa
 * qualquer outra palavra na língua-alvo que não esteja em `extraWords`.
 */
export function createCoverage(locale: string, report: Report) {
  const taught = new Set<string>();
  /** Sons e formas que uma nota já dada mostrou (ex.: `ce`, `ghi`): só servem para explicar. */
  const explained = new Set<string>();
  const items = new Map<string, string[]>();
  /** Palavras desta unidade que ainda vão aparecer num passo de vocabulário. */
  let upcoming = new Map<string, string>();
  const allExtras: Extra[] = [];
  let extras: Extra[] = [];

  const wordsOf = (item: VocabItem) =>
    [item.target, ...Object.values(item.forms)].flatMap((text) => tokenize(text, locale));

  function check(text: string, place: Place, allowed: (word: string) => boolean = () => false) {
    for (const word of new Set(tokenize(text, locale))) {
      if (taught.has(word)) continue;
      const matches = extras.filter((extra) => extra.words.includes(word));
      for (const extra of matches) extra.used = true;
      if (matches.length > 0 || allowed(word)) continue;
      report(
        place.file,
        `${place.id}: a palavra "${word}" ainda não foi ensinada (em "${text}"). ` +
          'Ensina-a antes (vocabulário, forma em "forms" ou expressão), muda o texto ou, ' +
          'se for um nome próprio ou uma expressão fixa, junta-a a "extraWords" no unit.json',
      );
    }
  }

  const checkRich = (text: string, place: Place, allowed?: (word: string) => boolean) => {
    for (const part of targetParts(text)) {
      check(part, place, (word) => explained.has(word) || (allowed?.(word) ?? false));
    }
  };

  return {
    check,
    checkRich,

    startUnit(file: string, unit: Unit) {
      extras = unit.extraWords.map((text) => ({
        text,
        file,
        words: tokenize(text, locale),
        used: false,
      }));
      allExtras.push(...extras);
      for (const item of unit.vocab) items.set(item.id, wordsOf(item));
      upcoming = new Map(
        unit.vocab
          .filter(({ target }) => tokenize(target, locale).length === 1)
          .flatMap((item) => wordsOf(item).map((word) => [word, item.id] as const)),
      );
    },

    /** O exame de nível não tem `extraWords`: valem os das unidades anteriores. */
    startExam() {
      extras = allExtras;
    },

    /** As palavras de um passo: aparecem juntas, por isso os exemplos podem usar qualquer uma. */
    teach(step: readonly VocabItem[], file: string) {
      for (const item of step) for (const word of wordsOf(item)) taught.add(word);
      for (const item of step) {
        const place = { file, id: item.id };
        for (const example of item.examples) check(example.target, place);
        for (const note of item.notes) checkRich(note.text, place);
      }
    },

    /** Formas novas de uma palavra já dada: contam como ensinadas a partir daqui. */
    forms({ id, item, forms, examples }: NewForm, file: string) {
      const words = Object.values(forms).flatMap((text) => tokenize(text, locale));
      items.set(item, [...(items.get(item) ?? []), ...words]);
      for (const word of words) taught.add(word);
      for (const example of examples) check(example.target, { file, id });
    },

    /** Algum destes textos está, inteiro, em `text`? */
    hasAny(text: string, wanted: readonly string[]) {
      const words = ` ${tokenize(text, locale).join(' ')} `;
      return wanted.some((other) => words.includes(` ${tokenize(other, locale).join(' ')} `));
    },

    /** Uma nota pode mostrar as formas que ela própria apresenta entre `[[ ]]`. */
    grammar(note: GrammarNote, file: string) {
      const shownByNote = new Set(
        noteRichTexts(note)
          .flatMap(targetParts)
          .flatMap((part) => tokenize(part, locale)),
      );
      const allowed = (word: string) => shownByNote.has(word);
      for (const word of shownByNote) explained.add(word);
      const place = { file, id: note.id };
      for (const word of shownByNote) {
        const later = taught.has(word) ? undefined : upcoming.get(word);
        if (!later) continue;
        report(
          file,
          `${note.id}: mostra "${word}", que só se ensina mais à frente nesta unidade (${later}). ` +
            'Usa uma palavra já dada, ou passa a nota para depois',
        );
      }
      for (const example of note.examples) check(example.target, place, allowed);
      // `wrong` fica de fora: é um erro de propósito.
      for (const mistake of note.commonMistakes) check(mistake.right, place, allowed);
    },

    exercise(exercise: Exercise, file: string) {
      const texts = exerciseTexts(exercise);
      const references = [
        ...texts.filter(({ use }) => use === 'shown').flatMap(({ text }) => tokenize(text, locale)),
        ...exercise.trains.vocab.flatMap((id) => items.get(id) ?? []),
      ];
      const tolerated = new Set<string>();
      const allowedWrong = (word: string) => {
        const isAllowed = references.some((reference) => isVariant(word, reference));
        if (isAllowed) tolerated.add(word);
        return isAllowed;
      };
      const place = { file, id: exercise.id };
      for (const { text, use } of texts) {
        if (use === 'shown') check(text, place);
        else if (use === 'wrong') check(text, place, allowedWrong);
        else check(text, place, () => true);
      }
      // A explicação pode citar a forma errada que está a explicar.
      checkRich(exercise.explanation, place, (word) => tolerated.has(word));
    },

    /** Chamar no fim do curso: cada entrada de `extraWords` tem de ter servido para alguma coisa. */
    reportUnusedExtras() {
      for (const { file, text, used } of allExtras) {
        if (used) continue;
        report(
          file,
          `extraWords: "${text}" não é preciso (não aparece na unidade ou já foi ensinado). Apaga-o`,
        );
      }
    },
  };
}

export type Coverage = ReturnType<typeof createCoverage>;

export const noteRichTexts = (note: GrammarNote): string[] => [
  note.title,
  note.summary,
  ...note.explanation,
  note.comparison,
  ...note.tables.flatMap((table) => [table.caption, ...table.headers, ...table.rows.flat()]),
  ...note.commonMistakes.map((mistake) => mistake.why),
];
