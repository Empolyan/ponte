import { describe, expect, it } from 'vitest';
import { exerciseSchema } from '../schemas/exercise.ts';
import { gradeWritten } from './gradeWritten.ts';
import { expandVariants, isValidPattern } from './variants.ts';

describe('expandVariants', () => {
  it('deixa tal como está uma resposta sem grupos', () => {
    expect(expandVariants('Sunt  acasă .')).toEqual(['Sunt  acasă .']);
  });

  it('um grupo só com um texto é opcional', () => {
    expect(expandVariants('(Eu )chamo-me Rita.')).toEqual(['Eu chamo-me Rita.', 'Chamo-me Rita.']);
  });

  it('com «|» escolhe-se um dos textos, que pode ser vazio', () => {
    expect(expandVariants('Como (se chama|é que se chama)( o senhor| a senhora|)?')).toEqual([
      'Como se chama o senhor?',
      'Como se chama a senhora?',
      'Como se chama?',
      'Como é que se chama o senhor?',
      'Como é que se chama a senhora?',
      'Como é que se chama?',
    ]);
  });

  it('acerta espaços, pontuação e maiúsculas', () => {
    expect(expandVariants('(Olá), (Ana )!')).toEqual(['Olá, Ana!', 'Olá,!', 'Ana!', '!']);
    expect(expandVariants('tenho (um |)cão')).toEqual(['tenho um cão', 'tenho cão']);
    expect(expandVariants('Ela (tem) uma irmã.')).toEqual(['Ela tem uma irmã.', 'Ela uma irmã.']);
  });

  it('acerta a maiúscula de cada frase, mas não depois de um algarismo', () => {
    expect(expandVariants('Olá! (Eu )sou a Rita. (Tu )és?')).toContain('Olá! Sou a Rita. És?');
    expect(expandVariants('(Trei|3) bilete.')).toEqual(['Trei bilete.', '3 bilete.']);
    expect(expandVariants('(um |)gato. (um |)cão')).toContain('gato. cão');
  });

  it('não repete respostas iguais', () => {
    expect(expandVariants('Olá(|, |)')).toEqual(['Olá', 'Olá,']);
  });
});

describe('isValidPattern', () => {
  it.each(['Olá.', '(Eu )sou a Rita.', 'É (o|a) Ana.', 'Sim(, sim|)!'])('aceita %s', (pattern) => {
    expect(isValidPattern(pattern)).toBe(true);
  });

  it.each([
    ['parênteses por fechar', '(Eu sou a Rita.'],
    ['grupo dentro de grupo', '((Eu) )sou a Rita.'],
    ['«|» fora de um grupo', 'sou|és'],
    ['grupo vazio', 'Olá()!'],
    ['uma das respostas fica vazia', '(Olá)!'],
    ['respostas a mais', '(a|b|c|d|e)(a|b|c|d|e)(a|b|c|d|e)(a|b|c|d|e) x'],
  ])('recusa: %s', (_name, pattern) => {
    expect(isValidPattern(pattern)).toBe(false);
  });
});

describe('variantes nas respostas', () => {
  const answers = ['Sou a Rita.', '(Eu )(sou|chamo-me)( a|) Rita.'];

  it('aceita todas as combinações e mostra a mais parecida', () => {
    for (const text of ['Sou Rita', 'eu chamo-me Rita', 'Chamo-me a Rita.']) {
      expect(gradeWritten(text, answers, { source: 'pt-PT' }).result).toBe('correct');
    }
    expect(gradeWritten('eu chamo-me Ritas', answers, { source: 'pt-PT' })).toMatchObject({
      result: 'wrong',
      answer: 'Eu chamo-me Rita.',
    });
  });

  it('o esquema quer a primeira resposta sem variantes, porque é a que se mostra', () => {
    const exercise = (list: string[]) => ({
      id: 'ex.1',
      type: 'translation',
      trains: { vocab: ['v.1'], grammar: [] },
      explanation: 'explicação',
      direction: 'targetToSource',
      prompt: 'Sunt Rita.',
      answers: list,
    });
    expect(exerciseSchema.safeParse(exercise(answers)).success).toBe(true);
    expect(exerciseSchema.safeParse(exercise([...answers].reverse())).success).toBe(false);
    expect(exerciseSchema.safeParse(exercise(['Sou a Rita.', 'Sou (a Rita.'])).success).toBe(false);
  });
});
