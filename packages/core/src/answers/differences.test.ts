import { describe, expect, it } from 'vitest';
import { target } from '../testing/fixtures.ts';
import { findDifferences } from './differences.ts';
import { gradeWritten, type WritingLanguage } from './gradeWritten.ts';

/** O que a pessoa vê: cada palavra em destaque na resposta mostrada, com o que se passou com ela. */
const inLanguage = (language: WritingLanguage) => (input: string, answers: string[]) => {
  const { result, answer } = gradeWritten(input, answers, language);
  expect(result).toBe('wrong');
  return findDifferences(input, answer, answers, language).map(
    ({ kind, index, word }) => `${kind} ${index} ${word}`,
  );
};
const inTarget = inLanguage({ target });
const inSource = inLanguage({ source: 'pt-PT', names: target });
const heard = inLanguage({ target, isSpoken: true });

// Os exercícios em que o teste como aluno mostrou que a explicação não tocava no erro.
const meeting = [
  'Bună, Vlad! Ești liber mâine? Ne vedem la cinci, la cafenea.',
  '(Bună|Salut), Vlad! (Ești liber mâine|Tu ești liber mâine|Mâine ești liber)? Ne (vedem|întâlnim) la (ora |)(cinci|5) (la|în) cafenea.',
  '(Bună|Salut), Vlad! (Ești liber mâine|Tu ești liber mâine|Mâine ești liber)? Ne (vedem|întâlnim) (la|în) cafenea la (ora |)(cinci|5).',
];
const library = [
  'Biblioteca este deschisă de la nouă până la opt.',
  'Biblioteca( este| e|-i) deschisă de la (ora |)(nouă|9) (până la|la) (ora |)(opt|8).',
  'Biblioteca( este| e|-i) deschisă între (orele |)(nouă|9) și (opt|8).',
];
const arrival = [
  'Chegamos à estação e esperamos no cais.',
  '(Nós )(chegamos|estamos a chegar) à estação( de comboios|) e (esperamos|ficamos à espera|estamos à espera|aguardamos) (no cais|na plataforma|na gare).',
];
const school = [
  'Școala este aproape: mergem pe jos.',
  'Școala( este| e|-i| se află) aproape( și| deci| așa că|) (noi )(mergem|ne ducem) pe jos.',
];

describe('findDifferences', () => {
  it('destaca só o que falhou, e não o que se escreveu de outra maneira aceite', () => {
    // «Salut» e a outra ordem também estavam certos: o problema era a hora.
    const salut = 'Salut Vlad! Ești liber mâine? Ne vedem la 17 la cafenea.';
    expect(inTarget(salut, meeting)).toEqual(['replaced 8 cinci']);
    const otherOrder = 'Bună Vlad! Mâine ești liber? Ne întâlnim la cafenea la 17.';
    expect(inTarget(otherOrder, meeting)).toEqual(['replaced 10 cinci']);
    // «9» vale o mesmo que «nouă».
    expect(inTarget('Biblioteca este deschisa de la 9 pana la 20', library)).toEqual([
      'replaced 8 opt',
    ]);
  });

  it('diz se a palavra falta, está trocada ou está noutro sítio', () => {
    expect(inTarget('Știi cît e ceasul', ['Știi cât e ceasul?'])).toEqual(['replaced 1 cât']);
    expect(inTarget('Biblioteca deschisă de la nouă până la opt', library)).toEqual([
      'missing 1 este',
    ]);
    expect(inTarget('Am frate un și o soră', ['Am un frate și o soră.'])).toEqual(['moved 1 un']);
    expect(heard('merg la birou cu tren nu cu mașina', ['Merg la birou cu trenul, nu cu mașina.']))
      // Sem a vírgula, para se ler bem sozinha.
      .toEqual(['replaced 4 trenul']);
  });

  it('serve à língua de origem', () => {
    expect(inSource('Vamos chegar à estação e esperamos no cais', arrival)).toEqual([
      'replaced 0 Chegamos',
    ]);
    // Uma palavra com hífen é uma só.
    expect(inSource('Encontramos-nos às cinco', ['Encontramo-nos às cinco.'])).toEqual([
      'replaced 0 Encontramo-nos',
    ]);
  });

  it('uma palavra a mais aponta-se no que a pessoa escreveu', () => {
    expect(inTarget('Merg la la birou', ['Merg la birou.'])).toEqual(['extra 1 la']);
    expect(inTarget('Eu nu merg la birou', ['(Eu )merg la birou.'])).toEqual(['extra 1 nu']);
  });

  it('os sinais em falta não são diferenças; um sinal errado ou a mais é', () => {
    expect(inTarget('Scoala este departe: mergem pe jos', school)).toEqual(['replaced 2 aproape']);
    expect(inTarget('Am o casă mâre', ['Am o casă mare.'])).toEqual(['replaced 3 mare']);
  });

  it('na outra maneira de dizer, destaca a parte que lhe corresponde', () => {
    expect(inTarget('Școala este aproape și ne duc pe jos', school)).toEqual(['replaced 3 mergem']);
  });

  it('não destaca nada quando quase nada coincide, nem numa resposta de uma só palavra', () => {
    expect(inTarget('Unde este ceasul meu', meeting)).toEqual([]);
    expect(inTarget('nu știu', meeting)).toEqual([]);
    expect(inTarget('coboram', ['coboară', 'se dau jos'])).toEqual([]);
    expect(inTarget('', meeting)).toEqual([]);
    expect(findDifferences('...', 'Bună!', ['Bună!'], { target })).toEqual([]);
  });

  it('metade certa ainda ajuda', () => {
    expect(inTarget('la biroul', ['la birou'])).toEqual(['replaced 1 birou']);
    expect(inTarget('un casă mare', ['o casă mică'])).toEqual([]);
  });

  it('conta as palavras como se veem, com travessões e espaços a mais', () => {
    expect(inTarget('Nu,  el merge acasă', ['— Nu, ea merge acasă.'])).toEqual(['replaced 2 ea']);
  });
});
