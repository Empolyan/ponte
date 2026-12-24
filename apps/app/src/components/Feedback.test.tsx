import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { Feedback } from './Feedback.tsx';
import { MissingSigns } from './MissingSigns.tsx';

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

  it('no quase certo, lê a palavra inteira e destaca só as letras com sinal', () => {
    renderInCourse(
      <Feedback result="almost">
        <MissingSigns label="Faltam sinais:" word="și" />
      </Feedback>,
    );
    expect(screen.getByText('și')).toBeInTheDocument();
    expect(screen.getByText('ș').parentElement).toHaveAttribute('data-base', 's');
  });
});
