import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { RichText } from './RichText.tsx';

it('mostra a marcação do curso, com o romeno na língua dele', () => {
  renderInCourse(<RichText text="Diz-se [[un caiet]], e **nunca** *o caiet*." />);
  const text = screen.getByText(/^Diz-se/);
  expect(text).toHaveTextContent('Diz-se un caiet, e nunca o caiet.');
  expect(text).toHaveAttribute('lang', 'pt-PT');
  expect(screen.getByText('un caiet')).toHaveAttribute('lang', 'ro');
  expect(screen.getByText('nunca').tagName).toBe('STRONG');
  expect(screen.getByText('o caiet').tagName).toBe('EM');
});

it('uma terminação não se parte no hífen; as outras palavras, sim', () => {
  renderInCourse(
    <RichText text="O nosso «-s» não existe: usa-se [[-i]] ou [[-e]], e **«-s»** nunca." />,
  );
  const kept = [...document.querySelectorAll('.whitespace-nowrap')].map((part) => part.textContent);
  expect(kept).toEqual(['«-s»', '-i', '-e', '«-s»']);
  expect(screen.getByText(/^O nosso/)).toHaveTextContent('usa-se -i ou -e, e «-s» nunca.');
});
