import type { GrammarNote } from '@ponte/core';
import { useId, type CSSProperties } from 'react';
import { RichText } from '../../components/RichText.tsx';
import { CELL_GAP, LABEL_SIZE, tableWidth } from './tableWidth.ts';

/**
 * Tabela de uma nota. Num ecrã estreito, a letra encolhe um pouco para ela caber. Se tivesse de encolher
 * de mais, a primeira coluna passa para cima das outras: em cada linha, a pessoa e, por baixo, os verbos.
 */
export function NoteTable({ table }: { table: GrammarNote['tables'][number] }) {
  const id = useId();
  const { width, stacked, isLong } = tableWidth(table);
  const row =
    'border-rule border-b stacked:col-span-full stacked:grid stacked:grid-cols-subgrid stacked:py-2';
  const cell = 'pr-(--cell-gap) last:pr-0 stacked:first:col-span-full stacked:py-0';
  return (
    // As larguras são contas feitas com as letras: se falharem por pouco, desliza a tabela e não o ecrã.
    <div
      role="region"
      aria-labelledby={id}
      tabIndex={0}
      {...(isLong && { 'data-long': true })}
      className="overflow-x-auto text-[length:min(1em,calc(100cqi/var(--fit)))] stacked:text-[length:min(1em,calc(100cqi/var(--fit-stacked)))]"
      style={
        {
          '--fit': width,
          '--fit-stacked': stacked,
          '--columns': table.headers.length - 1,
          '--cell-gap': `${CELL_GAP}em`,
          '--label-size': `${LABEL_SIZE}em`,
        } as CSSProperties
      }
    >
      {/* Papéis por extenso: ao mudar de forma, há browsers que deixam de a ver como uma tabela. */}
      <table
        role="table"
        className="w-full border-collapse text-left stacked:grid stacked:grid-cols-[repeat(var(--columns),auto)]"
      >
        <caption id={id} className="font-strong pb-2 text-left stacked:col-span-full stacked:block">
          <RichText text={table.caption} isStrong />
        </caption>
        <thead role="rowgroup" className="stacked:contents">
          <tr role="row" className={`border-t-ink border-t-2 ${row}`}>
            {table.headers.map((header) => (
              <th
                key={header}
                role="columnheader"
                scope="col"
                className={`text-ink-soft font-normal py-2 text-(length:--label-size) ${cell}`}
              >
                <RichText text={header} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="stacked:contents">
          {table.rows.map((texts) => (
            <tr key={texts.join('|')} role="row" className={row}>
              {texts.map((text, index) => (
                <td
                  key={index}
                  role="cell"
                  className={`stacked:first:text-ink-soft stacked:first:text-(length:--label-size) py-3 align-baseline ${cell}`}
                >
                  <RichText text={text} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
