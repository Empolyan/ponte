import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { TargetText } from './TargetText.tsx';

describe('TargetText', () => {
  it('põe a língua e marca só o que muda', () => {
    renderInCourse(<TargetText as="p" text="[o] cas[ă]" />);
    const text = screen.getByRole('paragraph');
    expect(text).toHaveAttribute('lang', 'ro');
    expect(text).toHaveTextContent('o casă');
    expect(screen.getByText('o')).toHaveClass('text-mark');
    expect(screen.getByText('ă')).toHaveClass('text-mark');
    expect(text).not.toHaveClass('text-mark');
  });

  it('lê-se com espaços mesmo quando a palavra gigante ocupa duas linhas', () => {
    renderInCourse(<TargetText as="h1" size="title" text="Cu trenul la Brașov" />);
    expect(screen.getByRole('heading', { name: 'Cu trenul la Brașov' })).toBeVisible();
  });

  it('anuncia a lacuna vazia na língua da interface e mostra-a preenchida', () => {
    const { rerender } = renderInCourse(<TargetText size="word" text="{1} frate" />);
    expect(screen.getByText('espaço em branco')).toHaveAttribute('lang', 'pt-PT');
    rerender(<TargetText size="word" text="{1} frate" gaps={['un']} />);
    expect(screen.getByText('un')).toBeVisible();
    expect(screen.queryByText('espaço em branco')).not.toBeInTheDocument();
  });
});
