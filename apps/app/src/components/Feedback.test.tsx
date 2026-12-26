import languageData from '@ponte/content/languages/ro.json';
import { gradeWritten, languageConfigSchema, type FieldGrade } from '@ponte/core';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { Feedback } from './Feedback.tsx';
import { MissingMarks } from './MissingMarks.tsx';

const target = languageConfigSchema.parse(languageData);
/** A frase que diz o que falta, e os sinais em destaque na palavra em grande. */
const message = () => screen.getByText(/^Falta/);
/** Corrige cada resposta sem os sinais, como se fossem os campos de um exercício. */
const withoutSigns = (...answers: string[]): FieldGrade[] =>
  answers.map((answer) => {
    const given = answer.normalize('NFD').replace(/\p{M}/gu, '');
    return { ...gradeWritten(given, [answer], { target }), given, side: 'target', differences: [] };
  });
const messages = () => screen.getAllByText(/^Falta/).map(({ textContent }) => textContent);
const drawnSigns = () => [...document.querySelectorAll('[data-base]')];

describe('Feedback', () => {
  it('a zona anunciada já existe, vazia, antes da resposta', () => {
    const { rerender } = renderInCourse(<Feedback result={null} actions={<button />} />);
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<Feedback result="correct" />);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Certo.');
  });

  it('num erro, mostra a resposta certa e a explicação com a língua marcada', () => {
    renderInCourse(
      <Feedback
        result="wrong"
        answer="[un] frate"
        explanation="[[Frate]] é masculino, por isso leva [[un]]."
      />,
    );
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Ainda não.');
    expect(status).toHaveTextContent('Resposta certa:un frate');
    expect(screen.getByText('Frate')).toHaveAttribute('lang', 'ro');
  });

  it('no quase certo, diz que sinal falta e destaca só esse', () => {
    const [issue] = gradeWritten('mulțumesc si', ['mulțumesc și'], { target }).words;
    if (!issue) throw new Error('sem palavras');
    renderInCourse(<MissingMarks fields={[{ side: 'target', words: [issue] }]} />);
    expect(message()).toHaveTextContent('Falta a vírgula por baixo do «s»: «ș».');
    expect(screen.getByText('și')).toBeInTheDocument();
    const [drawn, ...others] = drawnSigns();
    expect(others).toEqual([]);
    expect(drawn).toHaveTextContent('ș');
    expect(drawn).toHaveAttribute('data-base', 's');
  });

  it('não destaca os sinais que a pessoa pôs', () => {
    const [issue] = gradeWritten('manâncă', ['mănâncă'], { target }).words;
    if (!issue) throw new Error('sem palavras');
    renderInCourse(<MissingMarks fields={[{ side: 'target', words: [issue] }]} />);
    expect(message()).toHaveTextContent('Falta o arco por cima do «a»: «ă».');
    expect(drawnSigns()).toHaveLength(1);
  });

  it('com dois sinais na mesma letra, diz qual é qual, na língua deles', () => {
    const [issue] = gradeWritten('romana', ['română'], { target }).words;
    if (!issue) throw new Error('sem palavras');
    renderInCourse(<MissingMarks fields={[{ side: 'target', words: [issue] }]} />);
    expect(message()).toHaveTextContent(
      'Falta o acento circunflexo no «a»: «â». Falta o arco por cima do «a»: «ă».',
    );
    for (const letter of ['â', 'ă']) {
      expect(within(message()).getByText(letter)).toHaveAttribute('lang', 'ro');
    }
  });

  it.each([
    [
      'mananca',
      'mănâncă',
      'Faltam 2 arcos por cima do «a»: «ă». Falta o acento circunflexo no «a»: «â».',
    ],
    ['sase', 'șase', 'Falta a vírgula por baixo do «s»: «ș».'],
    [
      'Stiti',
      'Știți',
      'Falta a vírgula por baixo do «s»: «ș». Falta a vírgula por baixo do «t»: «ț».',
    ],
    [
      'inteleg',
      'înțeleg',
      'Falta o acento circunflexo no «i»: «î». Falta a vírgula por baixo do «t»: «ț».',
    ],
  ])('em romeno, «%s» em vez de «%s»', (given, answer, text) => {
    const [issue] = gradeWritten(given, [answer], { target }).words;
    if (!issue) throw new Error('sem palavras');
    renderInCourse(<MissingMarks fields={[{ side: 'target', words: [issue] }]} />);
    expect(message()).toHaveTextContent(text);
  });

  it.each([
    ['cha', 'chá', 'Falta o acento agudo no «a»: «á».'],
    ['voces', 'vocês', 'Falta o acento circunflexo no «e»: «ê».'],
    ['irma', 'irmã', 'Falta o til no «a»: «ã».'],
    ['as', 'às', 'Falta o acento grave no «a»: «à».'],
    ['cabeca', 'cabeça', 'Falta a cedilha no «c»: «ç».'],
    ['Muller', 'Müller', 'Falta um sinal: «ü» em vez de «u».'],
  ])('em português, «%s» em vez de «%s»', (given, answer, text) => {
    const [issue] = gradeWritten(given, [answer], { source: 'pt-PT' }).words;
    if (!issue) throw new Error('sem palavras');
    renderInCourse(<MissingMarks fields={[{ side: 'source', words: [issue] }]} />);
    expect(message()).toHaveTextContent(text);
  });

  it('o mesmo sinal em várias respostas diz-se uma vez, com as palavras a seguir', () => {
    renderInCourse(
      <MissingMarks fields={withoutSigns('înțeleg', 'înțelegi', 'înțelege', 'înțelegeți')} />,
    );
    expect(messages()).toEqual([
      'Falta o acento circunflexo no «i»: «î». Falta a vírgula por baixo do «t»: «ț».',
    ]);
    for (const word of ['înțeleg', 'înțelegi', 'înțelege', 'înțelegeți']) {
      expect(screen.getByText(word).parentElement).toHaveAttribute('lang', 'ro');
    }
    expect(drawnSigns()).toHaveLength(9);
  });

  it('palavras com só um sinal em comum também não repetem o aviso', () => {
    renderInCourse(<MissingMarks fields={withoutSigns('când', 'mănâncă', 'când')} />);
    expect(messages()).toEqual([
      'Falta o acento circunflexo no «a»: «â». Faltam 2 arcos por cima do «a»: «ă».',
    ]);
    // A mesma palavra em duas respostas mostra-se uma vez.
    expect(screen.getAllByText('când')).toHaveLength(1);
  });

  it('sinais diferentes ficam cada um com a sua palavra', () => {
    renderInCourse(<MissingMarks fields={withoutSigns('bună', 'știu')} />);
    expect(messages()).toEqual([
      'Falta o arco por cima do «a»: «ă».',
      'Falta a vírgula por baixo do «s»: «ș».',
    ]);
  });

  it('explica acentos portugueses e o hífen romeno', () => {
    const [accent] = gradeWritten('Ola', ['Olá'], { source: 'pt-PT' }).words;
    const [hyphen] = gradeWritten('mi e foame', ['Mi-e foame'], { target }).words;
    if (!accent || !hyphen) throw new Error('sem palavras');
    renderInCourse(
      <MissingMarks
        fields={[
          { side: 'source', words: [accent] },
          { side: 'target', words: [hyphen] },
        ]}
      />,
    );
    const [accented, joined] = screen.getAllByText(/^Falta/);
    expect(accented).toHaveTextContent('Falta o acento agudo no «a»: «á».');
    expect(screen.getByText('Olá').parentElement).toHaveAttribute('lang', 'pt-PT');
    expect(joined).toHaveTextContent('Falta o hífen depois de «Mi».');
    expect(screen.getByText('Mi')).toHaveAttribute('lang', 'ro');
  });
});
