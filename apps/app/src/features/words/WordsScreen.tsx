import { useLingui } from '@lingui/react';
import { itemState, type CefrLevel } from '@ponte/core';
import { useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Button } from '../../components/Button.tsx';
import { Page } from '../../components/Page.tsx';
import { SegmentedControl } from '../../components/SegmentedControl.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useCourseLanguage } from '../../components/courseLanguage.ts';
import { EmptyState } from '../../components/EmptyState.tsx';
import { knownWords, learnedIds } from '../course/learned.ts';
import { useOpenUnits, useProgress } from '../progress/progress.ts';
import { useAgenda } from '../review/useAgenda.ts';
import { matches } from '../search/matches.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';
import { focusHeading } from '../shell/screenTitle.ts';
import { useWordLabels, WORD_STATES, type Word } from './labels.ts';
import { WordRow } from './WordRow.tsx';

export interface WordFilters {
  q?: string | undefined;
  level?: CefrLevel | undefined;
  /** Número dentro do nível: só conta com o nível escolhido. */
  unit?: number | undefined;
  state?: Word['state'] | undefined;
}

export function WordsScreen({ filters }: { filters: WordFilters }) {
  const { i18n } = useLingui();
  const language = useCourseLanguage();
  const open = useOpenUnits();
  const progress = useProgress();
  const agenda = useAgenda();
  const { states } = useWordLabels();
  const navigate = useNavigate();
  // O texto vive aqui e é copiado para o endereço, que muda tarde de mais para mandar no campo.
  const [query, setQuery] = useState(filters.q ?? '');
  const { state } = filters;

  const setFilters = (change: WordFilters) =>
    void navigate({
      to: '/words',
      search: { ...filters, q: query || undefined, ...change },
      replace: true,
      resetScroll: false,
    });

  // Só o que já apareceu nas lições.
  const seen = useMemo(() => {
    const ids = learnedIds(open, progress, language);
    const words = knownWords(open, ids);
    return open.flatMap(({ ref, unit: { vocab } }): Word[] =>
      vocab
        .filter(({ id }) => ids.has(id))
        .map((item) => ({
          item: words.get(item.id) ?? item,
          unit: ref,
          state: itemState(agenda, item.id),
        })),
    );
  }, [open, progress, agenda, language]);
  const levels = [...new Set(seen.map(({ unit }) => unit.level))];
  // Com vários níveis, escolhe-se primeiro o nível: há uma unidade 1 em cada um.
  const level = levels.length > 1 ? levels.find((id) => id === filters.level) : levels[0];
  const units = [
    ...new Set(seen.flatMap(({ unit }) => (unit.level === level ? [unit.number] : []))),
  ];
  const number = level && filters.unit;
  const words = seen
    .filter(
      (word) =>
        (level === undefined || word.unit.level === level) &&
        (number === undefined || word.unit.number === number) &&
        (state === undefined || word.state === state) &&
        matches(query, [
          word.item.target,
          ...word.item.translations,
          ...Object.values(word.item.forms),
        ]),
    )
    .sort((a, b) => a.item.target.localeCompare(b.item.target, language.target.code));

  if (seen.length === 0) {
    return (
      <Page>
        <ScreenHeader title={i18n._('nav.words')} />
        <EmptyState text={i18n._('words.empty')} />
      </Page>
    );
  }

  return (
    <Page>
      <ScreenHeader title={i18n._('nav.words')} />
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
        {levels.length > 1 && (
          <SegmentedControl
            label={i18n._('words.level')}
            value={level ?? 'all'}
            onChange={(id) => {
              setFilters({ level: id === 'all' ? undefined : id, unit: undefined });
            }}
            options={[
              { id: 'all', label: i18n._('words.allLevels') },
              ...levels.map((id) => ({ id, label: id })),
            ]}
          />
        )}
        {units.length > 1 && (
          <SegmentedControl
            label={i18n._('words.unit')}
            value={number === undefined ? 'all' : String(number)}
            onChange={(id) => {
              setFilters({ unit: id === 'all' ? undefined : Number(id) });
            }}
            options={[
              { id: 'all', label: i18n._('words.all') },
              ...units.map(String).map((id) => ({ id, label: id })),
            ]}
          />
        )}
        <SegmentedControl
          label={i18n._('words.state')}
          value={state ?? 'all'}
          onChange={(id) => {
            setFilters({ state: id === 'all' ? undefined : id });
          }}
          options={[
            { id: 'all', label: i18n._('words.all') },
            ...WORD_STATES.map((id) => ({ id, label: states[id] })),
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
              setFilters({ q: undefined, level: undefined, unit: undefined, state: undefined });
              // Este botão desaparece.
              focusHeading();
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
