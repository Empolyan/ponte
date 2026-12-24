import languageData from '@ponte/content/languages/ro.json';
import { gradeWritten, languageConfigSchema } from '@ponte/core';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { Feedback } from './Feedback.tsx';
import { MissingMarks } from './MissingMarks.tsx';

const target = languageConfigSchema.parse(languageData);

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
    renderInCourse(<MissingMarks issue={issue} side="target" />);
    expect(screen.getByText('Falta a vírgula por baixo do «s».')).toBeVisible();
    expect(screen.getByText('și')).toBeInTheDocument();
    expect(screen.getByText('ș').parentElement).toHaveAttribute('data-base', 's');
  });

  it('não destaca os sinais que a pessoa pôs', () => {
    const [issue] = gradeWritten('manâncă', ['mănâncă'], { target }).words;
    if (!issue) throw new Error('sem palavras');
    const { container } = renderInCourse(<MissingMarks issue={issue} side="target" />);
    expect(screen.getByText('Falta o arco por cima do «a».')).toBeVisible();
    expect(container.querySelectorAll('[data-base]')).toHaveLength(1);
  });

  it('explica acentos portugueses e o hífen romeno', () => {
    const [accent] = gradeWritten('Ola', ['Olá'], { source: 'pt-PT' }).words;
    const [hyphen] = gradeWritten('mi e foame', ['Mi-e foame'], { target }).words;
    if (!accent || !hyphen) throw new Error('sem palavras');
    renderInCourse(
      <>
        <MissingMarks issue={accent} side="source" />
        <MissingMarks issue={hyphen} side="target" />
      </>,
    );
    expect(screen.getByText('Falta o acento agudo no «a».')).toBeVisible();
    expect(screen.getByText('Olá').parentElement).toHaveAttribute('lang', 'pt-PT');
    expect(screen.getByText('Falta o hífen depois de «Mi».')).toBeVisible();
  });
});
