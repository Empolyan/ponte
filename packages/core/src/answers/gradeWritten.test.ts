import { describe, expect, it } from 'vitest';
import { target } from '../testing/fixtures.ts';
import { gradeWritten } from './gradeWritten.ts';

const inTarget = (input: string, ...answers: string[]) => gradeWritten(input, answers, { target });
const inSource = (input: string, ...answers: string[]) =>
  gradeWritten(input, answers, { source: 'pt-PT' });

describe('gradeWritten na língua-alvo', () => {
  it('diz que letra falta em cada palavra, e o sinal', () => {
    expect(inTarget('fratii mananca', 'Frații mănâncă.')).toEqual({
      result: 'almost',
      answer: 'Frații mănâncă.',
      words: [
        {
          word: 'Frații',
          missing: [{ kind: 'sign', index: 3, letter: 'ț', base: 't', sign: 'commaBelow' }],
        },
        {
          word: 'mănâncă',
          missing: [
            { kind: 'sign', index: 1, letter: 'ă', base: 'a', sign: 'breve' },
            { kind: 'sign', index: 3, letter: 'â', base: 'a', sign: 'circumflex' },
            { kind: 'sign', index: 6, letter: 'ă', base: 'a', sign: 'breve' },
          ],
        },
      ],
    });
  });

  it('sinal errado ou a mais é erro, mesmo com outros em falta', () => {
    expect(inTarget('casă', 'casa').result).toBe('wrong');
    expect(inTarget('mânâncă', 'mănâncă').result).toBe('wrong');
    expect(inTarget('sorã', 'soră').result).toBe('wrong');
    expect(inTarget('Sî', 'și').result).toBe('wrong');
  });

  it('aceita letras decompostas, cedilhas e outros hífenes e apóstrofos', () => {
    expect(inTarget('s\u0326i', 'și').result).toBe('correct');
    expect(inTarget('\u015ei', 'Și').result).toBe('correct');
    expect(inTarget('Mi\u2011e foame', 'Mi-e foame.').result).toBe('correct');
    expect(inTarget('într\u2019o', "într'o").result).toBe('correct');
  });

  it('hífen trocado por espaço é «quase»; tudo junto ou hífen a mais é erro', () => {
    const almost = {
      result: 'almost',
      answer: 'Mi-e foame.',
      words: [{ word: 'Mi-e', missing: [{ kind: 'joiner', index: 2, letter: '-' }] }],
    };
    expect(inTarget('mi e foame', 'Mi-e foame.')).toEqual(almost);
    expect(inTarget('mi - e foame', 'Mi-e foame.')).toEqual(almost);
    expect(inTarget('mie foame', 'Mi-e foame.').result).toBe('wrong');
    expect(inTarget('la văzut', 'L-a văzut.').result).toBe('wrong');
    expect(inTarget('mă-numesc Ana', 'Mă numesc Ana.').result).toBe('wrong');
  });

  it('conta a posição a seguir ao hífen', () => {
    expect(inTarget('dă-mi cartile', 'Dă-mi cărțile').result).toBe('almost');
    const grade = inTarget('ajuta-ma', 'Ajută-mă');
    expect(grade.words[0]?.missing.map(({ index }) => index)).toEqual([4, 7]);
  });

  it('uma gralha é erro: podia ser outra forma', () => {
    expect(inTarget('prietenii', 'prietenul').result).toBe('wrong');
    expect(inTarget('universitatae', 'universitate').result).toBe('wrong');
  });

  it('mostra a resposta mais parecida; sem semelhança, a principal', () => {
    const answers = [
      'Eu am un frate și o soră.',
      'Am un frate și o soră.',
      'Am o soră și un frate.',
    ];
    expect(inTarget('Am o sora si o frate', ...answers).answer).toBe(answers[2]);
    expect(inTarget('Sunt acas', 'Eu sunt acasă', 'Sunt acasă').answer).toBe('Sunt acasă');
    expect(inTarget('', ...answers).answer).toBe(answers[0]);
    expect(inTarget('xyz', ...answers).answer).toBe(answers[0]);
  });

  it('a quem erra, mostra a principal, salvo se outra estiver bem mais perto', () => {
    const live = ['Locuiesc la Lisabona.', '(Eu )(stau|trăiesc) la Lisabona.'];
    expect(inTarget('Moro la Lisabona', ...live).answer).toBe('Locuiesc la Lisabona.');
    expect(inTarget('Ea este romena', 'Ea este româncă.', 'Ea este română.').answer).toBe(
      'Ea este româncă.',
    );
    expect(inTarget('Eu trăies la Lisabona', ...live).answer).toBe('Eu trăiesc la Lisabona.');
  });

  it('a quem erra, não mostra uma palavra que nem ela escreveu nem está na principal', () => {
    // «Salon» é aceite, mas o curso ensina «sufragerie».
    const rooms = ['Suntem acasă, în sufragerie.', '(Noi )suntem acasă, în (sufragerie|salon).'];
    expect(inTarget('Noi suntem in sala, acasa', ...rooms).answer).toBe(
      'Noi suntem acasă, în sufragerie.',
    );
    expect(inTarget('Suntem acas, in salon', ...rooms).answer).toBe(
      'Suntem acasă, în salon.',
    );
    // Uma gralha na palavra que escolheu continua a contar como tê-la escrito.
    expect(inTarget('Suntem acasa, in saloon', ...rooms).answer).toBe('Suntem acasă, în salon.');
  });

  it('com várias quase certas, escolhe aquela a que faltam menos sinais', () => {
    expect(inTarget('fata', 'fâță', 'fată').answer).toBe('fată');
  });

  it('nunca aceita uma resposta sem letras', () => {
    expect(inTarget(' ?! ', '?').result).toBe('wrong');
  });
});

describe('gradeWritten na língua de origem', () => {
  it('acentos em falta são «quase», sem nome de sinal', () => {
    expect(inSource('A minha irma e estudante', 'A minha irmã é estudante.')).toEqual({
      result: 'almost',
      answer: 'A minha irmã é estudante.',
      words: [
        { word: 'irmã', missing: [{ kind: 'sign', index: 3, letter: 'ã', base: 'a', sign: null }] },
        { word: 'é', missing: [{ kind: 'sign', index: 0, letter: 'é', base: 'e', sign: null }] },
      ],
    });
    expect(inSource('avó', 'avô').result).toBe('wrong');
    expect(inSource('é', 'e').result).toBe('wrong');
  });

  it('hífen e espaço valem o mesmo; tudo junto é erro', () => {
    expect(inSource('chamo me Ana', 'Chamo-me Ana.').result).toBe('correct');
    expect(inSource('bom fim-de-semana', 'Bom fim de semana!').result).toBe('correct');
    expect(inSource('chamome Ana', 'Chamo-me Ana.').result).toBe('wrong');
  });
});

describe('nomes da língua-alvo num texto na língua de origem', () => {
  const inSourceWithNames = (input: string, ...answers: string[]) =>
    gradeWritten(input, answers, { source: 'pt-PT', names: target });

  it('os sinais que o teclado português não tem não se pedem num nome', () => {
    expect(inSourceWithNames('Vivo em Timisoara', 'Vivo em Timișoara.').result).toBe('correct');
    expect(inSourceWithNames('Sou o Stefan', 'Sou o Ștefan.').result).toBe('correct');
    // Com cedilha, como sai em alguns teclados.
    expect(inSourceWithNames('Vivo em Timi\u015foara', 'Vivo em Timișoara.').result).toBe(
      'correct',
    );
  });

  it('o resto do texto continua a pedir os acentos portugueses', () => {
    expect(inSourceWithNames('A irma do Stefan', 'A irmã do Ștefan.')).toMatchObject({
      result: 'almost',
      words: [{ word: 'irmã' }],
    });
    expect(inSourceWithNames('a lampada', 'a lâmpada').result).toBe('almost');
    expect(inSourceWithNames('Sou o Stefam', 'Sou o Ștefan.').result).toBe('wrong');
  });
});

describe('gradeWritten com uma transcrição de voz', () => {
  const spoken = (input: string, ...answers: string[]) =>
    gradeWritten(input, answers, { target, isSpoken: true });

  it('ignora o que não se ouve: hífenes e espaços', () => {
    expect(spoken('mie foame', 'Mi-e foame.').result).toBe('correct');
    expect(spoken('la văzut', 'L-a văzut.').result).toBe('correct');
    expect(spoken('mie sete', 'Mi-e foame.').result).toBe('wrong');
  });

  it('indica na mesma a palavra em que falta um sinal', () => {
    expect(spoken('mie foame mama', 'Mi-e foame, mamă').words).toEqual([
      { word: 'mamă', missing: [expect.objectContaining({ index: 3, sign: 'breve' })] },
    ]);
  });
});
