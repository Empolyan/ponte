import type { GrammarNote } from '@ponte/core';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeUnit } from '../../test/course.ts';
import { renderApp } from '../../test/renderApp.tsx';

const unit = makeUnit(1);
const [note] = unit.grammar;
if (!note) throw new Error('Unit without notes');

const open = async (change: Partial<GrammarNote>) => {
  const units = [{ ...unit, grammar: [{ ...note, ...change }] }];
  await renderApp(`/grammar/${note.id}`, undefined, { units });
  return screen.findByRole('heading', { level: 1 });
};
const shown = () => screen.getByRole('main').textContent;

it('na referência está tudo aberto, pela ordem do conteúdo', async () => {
  await open({
    summary: 'Resumo.',
    explanation: ['Primeiro.', 'Segundo.'],
    comparison: 'Como em português.',
    tables: [{ caption: 'Tabela', headers: ['A', 'B'], rows: [['1', '2']] }],
  });
  expect(screen.getByText('Primeiro.')).toBeVisible();
  expect(screen.getByText('Como em português.')).toBeVisible();
  expect(screen.queryByText('Ver a explicação completa')).toBeNull();
  const order = ['Resumo.', 'Primeiro.', 'Segundo.', 'Tabela', 'Comparação', 'Exemplos', 'Erros'];
  const places = order.map((text) => shown().indexOf(text));
  expect(places).not.toContain(-1);
  expect(places).toEqual(places.toSorted((a, b) => a - b));
});

describe('título', () => {
  it('só em romeno: a palavra em grande já é o título, e não se repete', async () => {
    const title = await open({ title: '[[Noi suntem]], [[ei sunt]]' });
    expect(title).toHaveTextContent('Noi suntem, ei sunt');
    expect(title).toHaveAttribute('lang', 'ro');
    expect(shown().match(/Noi suntem/g)).toHaveLength(1);
  });

  it('com português: a palavra em grande e o título, que o leitor de ecrã lê uma vez', async () => {
    const title = await open({ title: '[[A avea]]: «ter»' });
    expect(title).toHaveTextContent('A avea: «ter»');
    expect(shown().match(/A avea/g)).toHaveLength(2);
    expect(screen.getAllByText('A avea', { ignore: '[aria-hidden] *' })).toHaveLength(1);
  });

  it('sem romeno: só o título', async () => {
    const title = await open({ title: 'Contar até dez' });
    expect(title).toHaveTextContent('Contar até dez');
    expect(shown().match(/Contar até dez/g)).toHaveLength(1);
  });
});
