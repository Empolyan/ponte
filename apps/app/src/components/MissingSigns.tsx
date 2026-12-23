import { useCourseLanguage } from './courseLanguage.ts';

/** Letra sem o sinal, para a sobrepor à letra completa. O «i» perde o ponto. */
function withoutSign(character: string) {
  const [base = character] = character.normalize('NFD');
  return base === character ? null : base === 'i' ? 'ı' : base;
}

/**
 * Mostra a palavra em grande com os sinais em falta a cor: só a vírgula do «ș», só o arco do «ă».
 * A letra sem sinal, a tinta, fica por cima da letra completa.
 */
export function MissingSigns({ label, word }: { label: string; word: string }) {
  const { code, direction } = useCourseLanguage().target;
  return (
    <div className="@container flex flex-wrap items-center justify-between gap-x-4 sm:justify-start sm:gap-x-12">
      <p className="flex-[1_1_8rem] sm:flex-initial">{label}</p>
      <p lang={code} dir={direction} className="font-target font-medium max-w-full">
        <span className="sr-only">{word}</span>
        <span
          aria-hidden
          className="block leading-[1.1] tracking-[-0.025em] whitespace-nowrap"
          style={{ fontSize: `min(7rem, 30cqi, ${100 / Math.max(1, word.length * 0.62)}cqi)` }}
        >
          {Array.from(word.normalize('NFC'), (character, index) => {
            const base = withoutSign(character);
            if (!base) return character;
            return (
              <span
                key={index}
                data-base={base}
                className="text-almost after:text-ink inline-grid *:[grid-area:1/1] after:[grid-area:1/1] after:content-[attr(data-base)]"
              >
                <span>{character}</span>
              </span>
            );
          })}
        </span>
      </p>
    </div>
  );
}
