import { useLingui } from '@lingui/react';
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { useCourseLanguage } from './courseLanguage.ts';
import {
  fitLines,
  INLINE_SIZE,
  isKeptTogether,
  longestWord,
  sentenceScale,
  splitWords,
  type Piece,
  type Word,
} from './fitText.ts';

/** Largura máxima do texto gigante, em percentagem do espaço. Ex.: 37 → «O / familie». */
const GIANT = { word: 29, title: 37, hero: 61.5 } as const;
/** Num `span`, parte do espaço que a palavra mais longa pode ocupar: sobra lugar para o resto. */
const FLOWING = { index: 62, option: 70, form: 48, phrase: 100 } as const;

/**
 * Frase com lacunas: a maior letra com que ainda se vê toda num telemóvel, acima das teclas e dos
 * botões. Medida em 360 × 640 com as frases do curso.
 */
const sentenceSize = (scale: number) =>
  `max(var(--text-target-index), min(var(--text-target-form), ${16 * scale}rem, ${57 * scale}cqi))`;

/**
 * `inherit` usa o tamanho de quem o envolve; `inline` é para o meio de uma frase; `sentence`, para uma
 * frase inteira com lacunas, desce com o comprimento dela.
 */
export type TargetTextSize =
  'inline' | 'inherit' | 'sentence' | keyof typeof FLOWING | keyof typeof GIANT;

interface TargetTextProps {
  /** Texto na língua-alvo. `[ ]` marca o que muda; `{1}` abre uma lacuna. */
  text: string;
  size?: TargetTextSize;
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3';
  /** O que já está em cada lacuna, por ordem. `null` ou em falta: vazia. */
  gaps?: readonly (string | null)[];
  /** Tira o traço das lacunas depois de respondidas. */
  isResolved?: boolean;
  /** Desenha as lacunas de outra maneira: um campo para escrever. `gaps` passa a dizer só a largura. */
  renderGap?: (index: number) => ReactNode;
  /** Palavra em destaque numa lista: a unidade em curso. */
  isStrong?: boolean;
  id?: string;
  /** O mesmo texto já desenhado, com palavras em destaque. Só nos tamanhos que correm em linhas. */
  children?: ReactNode;
}

/** Todo o texto na língua-alvo passa por aqui: letra, `lang`, marcas e tamanho certos. */
export function TargetText({
  text,
  size = 'inline',
  as: Tag = 'span',
  gaps = [],
  isResolved = false,
  renderGap,
  isStrong = false,
  id,
  children,
}: TargetTextProps) {
  const { code, direction } = useCourseLanguage().target;
  const words = splitWords(text);
  const weight = isStrong ? 'font-mark' : 'font-medium';
  const shared = { id, lang: code, dir: direction };
  const pieces = (word: Word) =>
    word.map((piece, index) => (
      <PieceText key={index} piece={piece} {...{ gaps, isResolved, renderGap }} />
    ));

  if (size === 'word' || size === 'title' || size === 'hero') {
    const { lines, width } = fitLines(words, { gaps, widest: 100 / GIANT[size] });
    return (
      <Tag {...shared} className={`font-target ${weight} @container block w-full`}>
        <span
          className="target-fit -ml-[0.03em] block"
          style={
            {
              '--fit': width,
              '--fit-max': `var(--text-target-${size})`,
              '--fit-max-width': `${GIANT[size]}cqi`,
            } as CSSProperties
          }
        >
          {lines.map((line, index) => (
            <Fragment key={index}>
              {index > 0 && ' '}
              <span className="block whitespace-nowrap">{joinWords(line, pieces)}</span>
            </Fragment>
          ))}
        </span>
      </Tag>
    );
  }

  if (size === 'inherit') {
    return (
      <Tag {...shared} className={`font-target ${weight}`}>
        {joinWords(words, pieces)}
      </Tag>
    );
  }
  if (size === 'inline') {
    // A altura da linha continua a ser a do parágrafo.
    const fontSize = `min(${INLINE_SIZE}em, ${100 / longestWord(words, gaps)}cqi)`;
    return (
      <Tag {...shared} className={`font-target ${weight} leading-none`} style={{ fontSize }}>
        {children ?? joinWords(words, pieces)}
      </Tag>
    );
  }

  // Num diálogo, cada fala fica na sua linha. O espaço é para quem lê o texto seguido.
  const lines = text.split('\n').map(splitWords);
  // Sozinho na linha, mede-se por ela; ao lado de outras coisas, pelo contentor à volta.
  const isBlock = Tag !== 'span';
  return (
    <Tag
      {...shared}
      className={`font-target ${weight} ${isBlock ? '@container block w-full' : ''}`}
    >
      <span
        className={`target-flow ${renderGap ? 'leading-[1.4]' : ''}`}
        style={
          {
            '--fit': longestWord(words, gaps),
            '--fit-max':
              size === 'sentence'
                ? sentenceSize(sentenceScale(words, gaps))
                : `var(--text-target-${size})`,
            '--fit-room': `${isBlock || size === 'sentence' ? 100 : FLOWING[size]}cqi`,
          } as CSSProperties
        }
      >
        {lines.length === 1
          ? (children ?? joinWords(words, pieces))
          : lines.map((line, index) => (
              <Fragment key={index}>
                {index > 0 && ' '}
                <span className="block">{joinWords(line, pieces)}</span>
              </Fragment>
            ))}
      </span>
    </Tag>
  );
}

/** O browser deixa partir a linha entre uma lacuna e a pontuação: a vírgula ficava sozinha em baixo. */
const hasGapAndText = (word: Word) => word.length > 1 && word.some((piece) => 'gap' in piece);

const joinWords = (words: readonly Word[], render: (word: Word) => ReactNode) =>
  words.map((word, index) => (
    <Fragment key={index}>
      {index > 0 && ' '}
      {isKeptTogether(word) || hasGapAndText(word) ? (
        <span className="whitespace-nowrap">{render(word)}</span>
      ) : (
        render(word)
      )}
    </Fragment>
  ));

function PieceText({
  piece,
  gaps,
  isResolved,
  renderGap,
}: {
  piece: Piece;
  gaps: readonly (string | null)[];
  isResolved: boolean;
  renderGap: ((index: number) => ReactNode) | undefined;
}) {
  const { i18n } = useLingui();
  if (!('gap' in piece)) {
    return piece.marked ? <span className="text-mark font-mark">{piece.text}</span> : piece.text;
  }
  if (renderGap) return renderGap(piece.gap);
  const filled = gaps[piece.gap];
  if (filled && isResolved) {
    // Já sem traço, é texto como o resto: duas palavras podem ficar em duas linhas.
    return (
      <span key={filled} className="text-mark font-mark animate-enter whitespace-normal">
        {filled}
      </span>
    );
  }
  return (
    <span
      className={`text-mark font-mark relative inline-block min-w-[1.05em] text-center leading-none whitespace-normal ${
        isResolved
          ? ''
          : 'after:bg-mark after:absolute after:inset-x-0 after:top-[0.95em] after:h-[max(2px,0.035em)]'
      }`}
    >
      {filled ? (
        <span key={filled} className="animate-enter inline-block">
          {filled}
        </span>
      ) : (
        <>
          {/* Espaço invisível: dá à lacuna vazia a mesma linha de base da palavra. */}
          {'\u200b'}
          <span lang={i18n.locale} className="sr-only">
            {i18n._('target.gap')}
          </span>
        </>
      )}
    </span>
  );
}
