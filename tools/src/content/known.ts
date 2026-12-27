import type { Unit } from '@ponte/core';
import { normalise } from './text.ts';

interface Entry {
  text: string;
  /** Onde o curso o ensina, para a mensagem de erro. */
  where: string;
}

/** Tira o contexto que o autor pôs entre parênteses: `por favor (a um amigo)`. */
const withoutContext = (text: string) => text.replace(/\s*\([^()]*\)/g, '').trim();

/**
 * Traduções que o próprio curso dá, nos exemplos, diálogos, vocabulário e exercícios. Um exercício
 * não pode contradizê-las: se o curso ensina que «filha» é `fată`, `fată` tem de ser aceite.
 *
 * Só se comparam textos iguais. Um enunciado com contexto entre parênteses, como «Boa noite! (à
 * chegada)», é outro texto: é assim que o autor diz qual das traduções quer.
 */
export function createKnown(targetLocale: string, sourceLocale: string) {
  const bySource = new Map<string, Map<string, Entry>>();
  const byTarget = new Map<string, Map<string, Entry>>();
  const put = (map: Map<string, Map<string, Entry>>, key: string, value: string, entry: Entry) => {
    if (key === '' || value === '') return;
    const entries = map.get(key) ?? new Map<string, Entry>();
    if (!entries.has(value)) entries.set(value, entry);
    map.set(key, entries);
  };
  const add = (source: string, target: string, where: string) => {
    const targetKey = normalise(target, targetLocale);
    put(bySource, normalise(source, sourceLocale), targetKey, { text: target, where });
    // No sentido contrário, o contexto não faz parte da tradução.
    const plain = withoutContext(source);
    put(byTarget, targetKey, normalise(plain, sourceLocale), { text: plain, where });
  };

  return {
    addUnit(unit: Unit) {
      for (const item of unit.vocab) {
        for (const translation of item.translations) add(translation, item.target, item.id);
        for (const { source, target } of item.examples) add(source, target, item.id);
      }
      for (const { id, examples } of unit.newForms) {
        for (const { source, target } of examples) add(source, target, id);
      }
      for (const note of unit.grammar) {
        for (const { source, target } of note.examples) add(source, target, note.id);
      }
      for (const dialogue of unit.dialogues) {
        for (const { source, target, id } of dialogue.lines) add(source, target, id);
      }
      for (const exercise of unit.exercises) {
        switch (exercise.type) {
          case 'translation': {
            // Só a primeira resposta: as outras podem ser variantes menos comuns.
            const [answer = ''] = exercise.answers;
            if (exercise.direction === 'sourceToTarget') add(exercise.prompt, answer, exercise.id);
            else add(answer, exercise.prompt, exercise.id);
            break;
          }
          case 'dictation':
          case 'speaking':
            add(exercise.phrase.source, exercise.phrase.target, exercise.id);
            break;
          case 'listening':
            for (const { source, target } of exercise.transcript) add(source, target, exercise.id);
            break;
          case 'reading':
            for (const { source, target } of exercise.paragraphs) add(source, target, exercise.id);
            break;
          case 'wordBank':
            add(exercise.prompt, exercise.sentence, exercise.id);
            break;
          case 'matchPairs':
            for (const { source, target } of exercise.pairs) add(source, target, exercise.id);
            break;
        }
      }
    },
    /** Na língua-alvo, para um texto na língua de origem. */
    targetsOf: (source: string): Entry[] => [
      ...(bySource.get(normalise(source, sourceLocale))?.values() ?? []),
    ],
    /** Na língua de origem, para um texto na língua-alvo. */
    sourcesOf: (target: string): Entry[] => [
      ...(byTarget.get(normalise(target, targetLocale))?.values() ?? []),
    ],
  };
}
export type Known = ReturnType<typeof createKnown>;
