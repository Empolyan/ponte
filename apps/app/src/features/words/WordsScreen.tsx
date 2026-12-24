import { useLingui } from '@lingui/react';
import { plainText } from '@ponte/core';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { Page } from '../../components/Page.tsx';
import { SegmentedControl } from '../../components/SegmentedControl.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useDemo } from '../demo/content.ts';
import { matches } from '../search/matches.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';
import { useWordLabels, type Word } from './labels.ts';
import { WordRow } from './WordRow.tsx';

export interface WordFilters {
  q?: string | undefined;
  unit?: number | undefined;
  state?: Word['state'] | undefined;
}

const STATES = ['new', 'learning', 'known'] as const;

export function WordsScreen({ filters }: { filters: WordFilters }) {
  const { i18n } = useLingui();
  const { demo, language } = useDemo();
  const { states } = useWordLabels();
  const navigate = useNavigate();
  // O texto vive aqui e é copiado para o endereço, que muda tarde de mais para mandar no campo.
  const [query, setQuery] = useState(filters.q ?? '');
  const { unit, state } = filters;

  const setFilters = (change: WordFilters) =>
    void navigate({
      to: '/words',
      search: { ...filters, q: query || undefined, ...change },
      replace: true,
      resetScroll: false,
    });

  const units = [...new Set(demo.vocab.map(({ unitNumber }) => unitNumber))].sort((a, b) => a - b);
  const words = demo.vocab
    .filter(
      ({ item, unitNumber, state: wordState, forms }) =>
        (unit === undefined || unitNumber === unit) &&
        (state === undefined || wordState === state) &&
        matches(query, [
          item.target,
          ...item.translations,
          ...forms.flatMap(({ target, source }) => [plainText(target), source]),
        ]),
    )
    .sort((a, b) => a.item.target.localeCompare(b.item.target, language.code));

  return (
    <Page>
      <ScreenHeader title={i18n._('nav.words')} isDemo />
      <TextField
        kind="search"
        label={i18n._('words.search')}
        value={query}
        onChange={(value) => {
          setQuery(value);
          setFilters({ q: value || undefined });
        }}
      />
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        <SegmentedControl
          label={i18n._('words.unit')}
          value={unit === undefined ? 'all' : String(unit)}
          onChange={(id) => {
            setFilters({ unit: id === 'all' ? undefined : Number(id) });
          }}
          options={[
            { id: 'all', label: i18n._('words.all') },
            ...units.map((number) => ({ id: String(number), label: String(number) })),
          ]}
        />
        <SegmentedControl
          label={i18n._('words.state')}
          value={state ?? 'all'}
          onChange={(id) => {
            setFilters({ state: id === 'all' ? undefined : id });
          }}
          options={[
            { id: 'all', label: i18n._('words.all') },
            ...STATES.map((id) => ({ id, label: states[id] })),
          ]}
        />
      </div>
      <section>
        <p role="status" className="text-note text-ink-soft mb-2">
          {i18n._('words.count', { count: words.length })}
        </p>
        {words.length === 0 && (
          <Button
            variant="secondary"
            onPress={() => {
              setQuery('');
              setFilters({ q: undefined, unit: undefined, state: undefined });
            }}
          >
            {i18n._('words.clear')}
          </Button>
        )}
        {words.length > 0 && (
          <ul className="border-ink border-t-2">
            {words.map((word) => (
              <WordRow key={word.item.id} word={word} />
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
