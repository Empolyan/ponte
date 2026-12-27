import type { Exercise } from '@ponte/core';
import { describe, expect, it } from 'vitest';
import { audioFile, spokenTexts, type SpokenUnit } from './spoken.ts';

const base = { trains: { vocab: [], grammar: [] }, explanation: 'explicação' };
const phrase = (target: string) => ({ target, source: 'tradução' });

const unit = (exercises: Exercise[] = []): SpokenUnit => ({
  vocab: [{ target: 'bună', examples: [phrase('Bună, Ana!')] }],
  grammar: [{ examples: [phrase('Eu sunt Ana.')] }],
  dialogues: [{ lines: [phrase('Ce faci?'), phrase('Bună, Ana!')] }],
  lessons: [
    { steps: [{ id: 't', type: 'tip', title: 'Dica', body: 'Diz [[mulțumes[c]]] e [[pa]].' }] },
  ],
  review: { steps: [] },
  exercises,
});
const spokenIn = (exercise: Exercise) => spokenTexts(unit([exercise])).slice(5);

describe('spokenTexts', () => {
  it('junta tudo o que a app lê em voz alta, sem repetir', () => {
    expect(spokenTexts(unit())).toEqual([
      'bună',
      'Bună, Ana!',
      'Eu sunt Ana.',
      'Ce faci?',
      'mulțumesc',
    ]);
  });

  it('lê a resposta certa de uma escolha, e o enunciado só se for na língua-alvo', () => {
    const options = [
      { id: 'a', text: 'noapte', correct: false },
      { id: 'b', text: 'seara', correct: true },
    ];
    const exercise = {
      ...base,
      id: 'e',
      type: 'multipleChoice',
      prompt: 'tarde',
      options,
    } as const;
    expect(spokenIn({ ...exercise, promptSide: 'source', optionsSide: 'target' })).toEqual([
      'seara',
    ]);
    expect(spokenIn({ ...exercise, promptSide: 'target', optionsSide: 'source' })).toEqual([
      'tarde',
    ]);
  });

  it('abre a primeira resposta de uma tradução e lê o enunciado no sentido contrário', () => {
    const exercise = { ...base, id: 'e', type: 'translation', prompt: 'Eu vin.' } as const;
    const answers = ['(Eu )sunt bine.', 'Bine.'];
    expect(spokenIn({ ...exercise, direction: 'sourceToTarget', answers })).toEqual([
      'Eu sunt bine.',
    ]);
    expect(spokenIn({ ...exercise, direction: 'targetToSource', answers })).toEqual(['Eu vin.']);
  });

  it('preenche as lacunas e lê uma linha de cada vez', () => {
    expect(
      spokenIn({
        ...base,
        id: 'e',
        type: 'fillBlanks',
        template: 'Unde {1}?\nSunt {2}.',
        translation: 'tradução',
        blanks: [{ answers: ['ești', 'este'] }, { answers: ['bine'] }],
      }),
    ).toEqual(['Unde ești?', 'Sunt bine.']);
  });
});

describe('audioFile', () => {
  const settings = { voice: 'voz', speed: 'normal', pronunciation: { copii: 'kopˈiɪ' } } as const;

  it('dá sempre o mesmo nome ao mesmo texto, e outro se mudar a voz ou a velocidade', () => {
    const name = audioFile('Ai copii?', settings);
    expect(name).toMatch(/^[0-9a-f]{16}\.mp3$/);
    expect(audioFile('Ai copii?', settings)).toBe(name);
    expect(audioFile('Ai copii?', { ...settings, voice: 'outra' })).not.toBe(name);
    expect(audioFile('Ai copii?', { ...settings, speed: 'slow' })).not.toBe(name);
  });

  it('só muda com uma correção de pronúncia se o texto tiver essa palavra', () => {
    const changed = { ...settings, pronunciation: { copii: 'kˈopiɪ' } };
    expect(audioFile('Copii, veniți!', changed)).not.toBe(audioFile('Copii, veniți!', settings));
    expect(audioFile('copiii mei', changed)).toBe(audioFile('copiii mei', settings));
  });
});
