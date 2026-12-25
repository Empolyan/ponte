/** Família de ícones da Palavra: traço de 1,9 com pontas redondas, em grelha de 24. */
const paths = {
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M20 12H4.5M11 5.5L4.5 12l6.5 6.5',
  forward: 'M4 12h15.5M13 5.5l6.5 6.5-6.5 6.5',
  expand: 'M6 9.5l6 6 6-6',
  correct: 'M4.5 13l5 5.5L19.5 6',
  almost: 'M4 9.5c2.7-3 5.3-3 8 0s5.3 3 8 0M4 16.5c2.7-3 5.3-3 8 0s5.3 3 8 0',
  wrong: 'M6 6l12 12M18 6L6 18',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  mic: 'M12 14.500a3 3 0 0 0 3-3V6.500a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zM6 11.500a6 6 0 0 0 12 0M12 17.500V20.500',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20.5 20.5',
  shift: 'M12 4L4.5 12H8.5v7h7v-7h4z',
  settings:
    'M4 7h9M19 7h1M4 17h1M11 17h9M16 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  external: 'M8 5H5v14h14v-3M12.5 5H19v6.5M19 5l-9 9',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z',
  soundSlow: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z',
} as const;
export type IconName = keyof typeof paths;
export const iconNames = Object.keys(paths) as IconName[];

/** Partes que se mexem enquanto o áudio toca. */
const waves: Partial<Record<IconName, readonly string[]>> = {
  sound: ['M15.5 9.5a4 4 0 0 1 0 5', 'M18.3 7a8 8 0 0 1 0 10'],
  soundSlow: ['M16 12h.01', 'M20 12h.01'],
};

interface IconProps {
  name: IconName;
  /** Só quando o ícone diz algo que o texto ao lado não diz. Sem isto é decorativo. */
  label?: string;
  size?: 'small' | 'normal';
  isPlaying?: boolean;
}

export function Icon({ name, label, size = 'normal', isPlaying = false }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 fill-none stroke-current stroke-[1.9] ${size === 'small' ? 'size-4.5' : 'size-6'}`}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path d={paths[name]} />
      {waves[name]?.map((d, index) => (
        <path
          key={d}
          d={d}
          className={isPlaying ? 'animate-wave' : ''}
          style={{ animationDelay: `${index * 200}ms` }}
        />
      ))}
    </svg>
  );
}
