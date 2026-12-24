import { useLingui } from '@lingui/react';
import type { GrammarNote } from '@ponte/core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Page } from '../../components/Page.tsx';
import { plainRichText } from '../../components/plainRichText.ts';
import { RichText } from '../../components/RichText.tsx';
import { TextField } from '../../components/TextField.tsx';
import { useDemo } from '../demo/content.ts';
import { matches } from '../search/matches.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';

const searchable = ({ title, summary, explanation, comparison, tables }: GrammarNote) =>
  [
    title,
    summary,
    ...explanation,
    comparison,
    ...tables.flatMap(({ caption, rows }) => [caption, ...rows.flat()]),
  ].map(plainRichText);

export function GrammarScreen() {
  const { i18n } = useLingui();
  const { demo } = useDemo();
  const [query, setQuery] = useState('');
  const notes = demo.grammar.filter(({ note }) => matches(query, searchable(note)));
  return (
    <Page>
      <ScreenHeader title={i18n._('nav.grammar')} isDemo />
      <TextField kind="search" label={i18n._('grammar.search')} value={query} onChange={setQuery} />
      <section>
        <p role="status" className="text-note text-ink-soft mb-2">
          {i18n._('grammar.count', { count: notes.length })}
        </p>
        {notes.length > 0 && (
          <ul className="border-ink border-t-2">
            {notes.map(({ note, unitNumber }) => (
              <li key={note.id} className="border-rule border-b">
                <Link
                  to="/grammar/$noteId"
                  params={{ noteId: note.id }}
                  className="hover:bg-rule/40 @container flex flex-col gap-1 py-4"
                >
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="text-title font-strong">
                      <RichText text={note.title} isStrong />
                    </span>{' '}
                    <span className="text-note text-ink-soft">
                      {i18n._('unit.number', { number: unitNumber })}
                    </span>
                  </span>{' '}
                  <span className="text-ink-soft">
                    <RichText text={note.summary} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
