import type { SupportedExercise } from '@ponte/core';
import { useState } from 'react';
import { useStep } from './step.ts';

/**
 * O que se escreveu e ainda não se verificou. Fica só neste separador e só para o exercício que está
 * no ecrã: chega para uma página recarregada sem querer, e não é progresso.
 */
const KEY = 'ponte-draft';

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Sem armazenamento, também não há rascunho.
  }
}

function readDraft(id: string, count: number): string[] | null {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    if (!Array.isArray(saved)) return null;
    const [savedId, ...texts] = saved as unknown[];
    const isText = (text: unknown) => typeof text === 'string';
    return savedId === id && texts.length === count && texts.every(isText) ? texts : null;
  } catch {
    return null;
  }
}

function writeDraft(id: string, texts: readonly string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([id, ...texts]));
  } catch {
    // Escreve-se na mesma: só não sobrevive a recarregar.
  }
}

/** Texto de cada campo de um exercício de escrita, a começar pelo rascunho, se houver. */
export function useDraft({ id }: SupportedExercise, count = 1) {
  const { sessionId } = useStep();
  const key = `${sessionId} ${id}`;
  const [texts, setTexts] = useState<readonly string[]>(
    () => readDraft(key, count) ?? Array<string>(count).fill(''),
  );
  const setText = (text: string, index = 0) => {
    const next = texts.map((current, i) => (i === index ? text : current));
    setTexts(next);
    writeDraft(key, next);
  };
  const isMissing = (index: number) => !texts[index]?.trim();
  const missing = texts.filter((_text, index) => isMissing(index)).length;
  return {
    texts,
    text: texts[0] ?? '',
    setText,
    isComplete: missing === 0,
    /** Já há alguma coisa escrita, mas não em todos os campos. */
    isPartial: missing > 0 && missing < count,
    /** Enter passa ao campo que falta. Se não faltar outro, verifica. */
    enterKeyHint: (index = 0) =>
      missing > (isMissing(index) ? 1 : 0) ? ('next' as const) : ('done' as const),
  };
}
