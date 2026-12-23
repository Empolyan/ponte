import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { ChoiceGroup } from './ChoiceGroup.tsx';

const options = [
  { id: 'un', text: '[un]' },
  { id: 'o', text: '[o]' },
];

describe('ChoiceGroup', () => {
  it('devolve o id da opção escolhida', async () => {
    const onChange = vi.fn();
    renderInCourse(
      <ChoiceGroup label="Artigo" options={options} value={null} onChange={onChange} />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'o' }));
    expect(onChange).toHaveBeenCalledWith('o');
  });

  it('depois de verificar, diz em texto o que está certo e errado e bloqueia', async () => {
    const onChange = vi.fn();
    renderInCourse(
      <ChoiceGroup
        label="Artigo"
        options={options}
        value="o"
        onChange={onChange}
        correctIds={['un']}
      />,
    );
    expect(screen.getByRole('radio', { name: 'o errada' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'un certa' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
