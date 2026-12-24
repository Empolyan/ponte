import { describe, expect, it } from 'vitest';
import { gradeText } from './gradeText.ts';
import { parseMarks, plainText } from '../language/marks.ts';

const ro = {
  code: 'ro',
  diacriticFolding: { ă: 'a', â: 'a', î: 'i', ș: 's', ț: 't' },
  forbiddenCharacters: [{ character: '\u015f', replacement: 'ș' }],
};
const answers = ['Am un frate și o soră.', 'Eu am un frate și o soră.'] as const;

describe('gradeText', () => {
  it('ignora maiúsculas, espaços e pontuação', () => {
    expect(gradeText('  am un  FRATE și o soră ', answers, ro).result).toBe('correct');
    expect(gradeText('Eu am un frate și o soră.', answers, ro).result).toBe('correct');
  });

  it('aceita as variantes com cedilha de alguns teclados', () => {
    expect(gradeText('Am un frate \u015fi o soră', answers, ro).result).toBe('correct');
  });

  it('diz em que palavras faltam sinais', () => {
    expect(gradeText('Am un frate si o sora', answers, ro)).toEqual({
      result: 'almost',
      answer: answers[0],
      words: ['și', 'soră'],
    });
  });

  it('não perdoa outros erros', () => {
    for (const input of [
      '',
      'Am o frate și o soră',
      'Am un frate ți o soră',
      'Am un frățe și o soră',
    ]) {
      expect(gradeText(input, answers, ro)).toEqual({ result: 'wrong', answer: answers[0] });
    }
  });
});

describe('parseMarks', () => {
  it('separa as partes marcadas', () => {
    expect(parseMarks('[o] cas[ă]')).toEqual([
      { text: 'o', marked: true },
      { text: ' cas', marked: false },
      { text: 'ă', marked: true },
    ]);
    expect(plainText('[o] cas[ă]')).toBe('o casă');
    expect(parseMarks('casa')).toEqual([{ text: 'casa', marked: false }]);
  });
});
