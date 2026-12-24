import { useLingui } from '@lingui/react';
import { Button } from '../../components/Button.tsx';
import { Page } from '../../components/Page.tsx';
import { useDemo } from '../demo/content.ts';
import { ScreenHeader } from '../shell/ScreenHeader.tsx';
import { WordRow } from '../words/WordRow.tsx';

export function ReviewScreen() {
  const { i18n } = useLingui();
  const { demo } = useDemo();
  // Só se revê o que já foi visto.
  const seen = demo.vocab.filter(({ state }) => state !== 'new').slice(0, demo.dueWords);
  return (
    <Page>
      <ScreenHeader title={i18n._('nav.review')} isDemo />
      <section className="flex flex-col gap-3">
        <p className="text-title">{i18n._('review.due', { count: demo.dueWords })}</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="w-full sm:w-64">
            <Button isDisabled aria-describedby="review-soon">
              {i18n._('review.start')}
            </Button>
          </div>
          <p id="review-soon" className="text-note text-ink-soft">
            {i18n._('review.soon')}
          </p>
        </div>
      </section>
      <section>
        <h2 className="text-note text-ink-soft mb-2">
          {seen.length < demo.dueWords
            ? i18n._('review.sample', { shown: seen.length, total: demo.dueWords })
            : i18n._('review.words')}
        </h2>
        <ul className="border-ink border-t-2">
          {seen.map((word) => (
            <WordRow key={word.item.id} word={word} />
          ))}
        </ul>
      </section>
    </Page>
  );
}
