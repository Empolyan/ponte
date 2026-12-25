import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderInCourse } from '../test/renderInCourse.tsx';
import { LetterHint, LetterHintText } from './LetterHint.tsx';
import { parseLetterHint } from './parseLetterHint.ts';

describe('parseLetterHint', () => {
  it('lê a pista do motor, com uma ou várias palavras', () => {
    expect(parseLetterHint('ș… (2)')).toEqual([{ first: 'ș', length: 2 }]);
    expect(parseLetterHint('c… t… n… (3, 2, 7)')).toEqual([
      { first: 'c', length: 3 },
      { first: 't', length: 2 },
      { first: 'n', length: 7 },
    ]);
  });

  it.each(['', 'acaba em ă', 'verbo «ser»', 'c… p… (2)', 'começa por c… (olha bem)'])(
    'uma pista escrita por quem fez o curso fica como está: «%s»',
    (hint) => {
      expect(parseLetterHint(hint)).toBeNull();
    },
  );
});

it('mostra a letra e um traço por cada uma que falta, e di-lo por extenso', () => {
  const words = [{ first: 'o', length: 1 }];
  const { container, unmount } = renderInCourse(<LetterHint words={words} />);
  const pattern = container.querySelector('[aria-hidden]');
  expect(pattern).toHaveTextContent(/^o$/);
  expect(pattern?.querySelectorAll('[class*="border-b"]')).toHaveLength(0);
  unmount();
  renderInCourse(<LetterHintText words={words} />);
  expect(screen.getByText('o')).toHaveAttribute('lang', 'ro');
  expect(screen.getByText('o').parentElement).toHaveTextContent(
    'Pista: começa por o e só tem essa letra.',
  );
});
