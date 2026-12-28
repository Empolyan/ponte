import type { Exercise } from '@ponte/core';
import { describe, expect, it } from 'vitest';
import { audioFile, spokenForm, spokenInExam, spokenTexts, type SpokenUnit } from './spoken.ts';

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

  it('lê as formas novas de palavras antigas, uma a uma, e os exemplos', () => {
    const newForms = [
      { forms: { plural: 'bune', feminine: 'bună' }, examples: [phrase('Sunt bune.')] },
    ];
    expect(spokenTexts({ ...unit(), newForms }).slice(4, 6)).toEqual(['bune', 'Sunt bune.']);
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

  it('lê um texto parágrafo a parágrafo, e a resposta-modelo de um texto livre', () => {
    const paragraphs = [phrase('Caut o casă.'), phrase('Sunați-mă!')];
    expect(
      spokenIn({ ...base, id: 'e', type: 'reading', title: 'Anúncio', paragraphs, questions: [] }),
    ).toEqual(['Caut o casă.', 'Sunați-mă!']);
    expect(
      spokenIn({
        ...base,
        id: 'e',
        type: 'freeWriting',
        prompt: 'escreve',
        minWords: 1,
        maxWords: 9,
        modelAnswer: phrase('Mă trezesc devreme.'),
        checklist: ['um', 'dois'],
      }),
    ).toEqual(['Mă trezesc devreme.']);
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

describe('spokenInExam', () => {
  it('junta o que se ouve em todas as partes, sem repetir', () => {
    const dictation = (id: string, target: string): Exercise => ({
      ...base,
      id,
      type: 'dictation',
      phrase: phrase(target),
      alternatives: [],
    });
    const sections = [
      { exercises: [dictation('a', 'Bună!'), dictation('b', 'Pa!')] },
      { exercises: [dictation('c', 'Bună!'), dictation('d', 'Pe mâine!')] },
    ];
    expect(spokenInExam({ sections })).toEqual(['Bună!', 'Pa!', 'Pe mâine!']);
  });
});

describe('spokenForm', () => {
  const form = (text: string) => spokenForm(text, { '2 supe': 'două supe', '1 mai': 'întâi mai' });

  it('acaba sempre com um sinal, para a voz não cortar o fim', () => {
    expect(form('bună')).toBe('bună.');
    expect(form('Ce faci?')).toBe('Ce faci?');
    expect(form('Mă numesc…')).toBe('Mă numesc.');
  });

  it('faz uma pausa nas reticências', () => {
    expect(form('un câine… mic')).toBe('un câine, mic.');
  });

  it('faz uma pausa entre as linhas de uma lista, mas não a meio de uma frase', () => {
    expect(form('Meniu:\nmere 5 lei\nroșii 9 lei')).toBe('Meniu: mere 5 lei, roșii 9 lei.');
    expect(form('Listă:\n– mere\n– ouă')).toBe('Listă: mere, ouă.');
    expect(form('Sunt Ana.\nSeara lucrez\nla birou.')).toBe('Sunt Ana. Seara lucrez la birou.');
  });

  it('diz os números como a língua pede, só quando são os da lista', () => {
    expect(form('Pe 1 mai: 2 supe')).toBe('Pe întâi mai: două supe.');
    expect(form('11 mai, 2 supermarketuri')).toBe('11 mai, 2 supermarketuri.');
  });
});

describe('audioFile', () => {
  const settings = { voice: 'voz', pronunciation: { copii: 'kopˈiɪ' } } as const;

  it('dá sempre o mesmo nome ao mesmo texto, e outro se mudar a voz', () => {
    const name = audioFile('Ai copii?', settings);
    expect(name).toMatch(/^[0-9a-f]{16}\.mp3$/);
    expect(audioFile('Ai copii?', settings)).toBe(name);
    expect(audioFile('Ai copii?', { ...settings, voice: 'outra' })).not.toBe(name);
  });

  it('só muda com uma correção de pronúncia se o texto tiver essa palavra', () => {
    const changed = { ...settings, pronunciation: { copii: 'kˈopiɪ' } };
    expect(audioFile('Copii, veniți!', changed)).not.toBe(audioFile('Copii, veniți!', settings));
    expect(audioFile('copiii mei', changed)).toBe(audioFile('copiii mei', settings));
  });
});
