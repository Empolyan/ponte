import type { Exercise } from '@ponte/core';
import { expect, it } from 'vitest';
import { listAnswers } from './answers.ts';

const base = { trains: { vocab: ['v-1'], grammar: [] }, explanation: 'explicação' };

it('abre todas as variantes de uma tradução, sem as repetir', () => {
  const exercise: Exercise = {
    ...base,
    id: 'ex-1',
    type: 'translation',
    direction: 'sourceToTarget',
    prompt: 'Não sou romena.',
    answers: ['Nu sunt româncă.', '(Eu )nu sunt (româncă|română).'],
  };
  expect(listAnswers([exercise])).toBe(
    [
      '## ex-1',
      'Não sou romena.',
      '- Nu sunt româncă.',
      '- Eu nu sunt româncă.',
      '- Eu nu sunt română.',
      '- Nu sunt română.',
    ].join('\n'),
  );
});

it('junta às respostas de um ditado as outras grafias aceites', () => {
  const exercise: Exercise = {
    ...base,
    id: 'ex-1',
    type: 'dictation',
    phrase: { target: 'Am doi frați.', source: 'Tenho dois irmãos.' },
    alternatives: ['Am 2 frați.'],
  };
  expect(listAnswers([exercise])).toBe(
    ['## ex-1', 'Tenho dois irmãos.', '- Am doi frați.', '- Am 2 frați.'].join('\n'),
  );
});

it('mostra a frase inteira para cada resposta de cada lacuna', () => {
  const exercise: Exercise = {
    ...base,
    id: 'ex-1',
    type: 'fillBlanks',
    template: 'Ana {1} o {2}.',
    translation: 'A Ana tem uma irmã.',
    blanks: [{ answers: ['are'] }, { answers: ['soră', 'surioară'] }],
  };
  expect(listAnswers([exercise])).toBe(
    ['## ex-1', 'A Ana tem uma irmã.', '- Ana are o soră.', '- Ana are o surioară.'].join('\n'),
  );
});

it('mostra as peças do banco, para se verem as ordens que faltam', () => {
  const exercise: Exercise = {
    ...base,
    id: 'ex-1',
    type: 'wordBank',
    prompt: 'A Ana está aqui.',
    bank: ['aici', 'Ana', 'este', 'sunt'],
    answers: [
      ['Ana', 'este', 'aici'],
      ['aici', 'este', 'Ana'],
    ],
    sentence: 'Ana este aici.',
  };
  expect(listAnswers([exercise])).toBe(
    [
      '## ex-1',
      'A Ana está aqui. [aici · Ana · este · sunt]',
      '- Ana este aici',
      '- aici este Ana',
    ].join('\n'),
  );
});

it('mostra as formas aceites em cada casa de uma tabela', () => {
  const exercise: Exercise = {
    ...base,
    id: 'ex-1',
    type: 'inflection',
    lemma: 'a avea',
    instruction: 'Presente',
    cells: [{ label: 'eu', labelSide: 'target', answers: ['am', '(eu )am'] }],
  };
  expect(listAnswers([exercise])).toBe(
    ['## ex-1', 'a avea: Presente', '- eu: am / eu am'].join('\n'),
  );
});

it('deixa de fora os exercícios em que só se escolhe', () => {
  const exercise: Exercise = {
    ...base,
    id: 'ex-1',
    type: 'matchPairs',
    pairs: [
      { target: 'casă', source: 'casa' },
      { target: 'ușă', source: 'porta' },
      { target: 'pat', source: 'cama' },
    ],
  };
  expect(listAnswers([exercise])).toBe('');
});
