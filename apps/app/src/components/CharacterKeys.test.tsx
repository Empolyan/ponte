import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { TextField } from './TextField.tsx';

function Field({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <TextField isTarget kind="multiline" label="Resposta" value={value} onChange={setValue} />;
}
const input = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Resposta' });

describe('CharacterKeys', () => {
  it('insere na posição do cursor sem tirar o foco ao campo', async () => {
    renderInCourse(<Field initial="Am i o" />);
    await userEvent.click(input());
    input().setSelectionRange(3, 3);
    await userEvent.click(screen.getByRole('button', { name: 'ș' }));
    expect(input()).toHaveValue('Am și o');
    expect(input()).toHaveFocus();
    expect(input().selectionStart).toBe(4);
  });

  it('substitui o texto selecionado', async () => {
    renderInCourse(<Field initial="sora" />);
    input().setSelectionRange(3, 4);
    await userEvent.click(screen.getByRole('button', { name: 'ă' }));
    expect(input()).toHaveValue('soră');
  });

  it('escreve uma maiúscula e volta às minúsculas', async () => {
    renderInCourse(<Field />);
    const upper = screen.getByRole('button', { name: 'Maiúsculas' });
    await userEvent.click(upper);
    expect(upper).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Ș' }));
    await userEvent.click(screen.getByRole('button', { name: 'ț' }));
    expect(input()).toHaveValue('Șț');
  });

  it('usa-se só com o teclado, com as setas entre teclas', async () => {
    renderInCourse(<Field />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(input()).toHaveValue('â');
    expect(screen.getByRole('button', { name: 'â' })).toHaveFocus();
  });
});
