import { Label, RadioButton, RadioField, RadioGroup } from 'react-aria-components';

interface SegmentedControlProps<T extends string> {
  label: string;
  isLabelHidden?: boolean;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}

/** Escolha única entre poucas opções curtas: tema, velocidade, filtros. */
export function SegmentedControl<T extends string>({
  label,
  isLabelHidden = false,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <RadioGroup
      value={value}
      onChange={(id) => {
        const option = options.find((entry) => entry.id === id);
        if (option) onChange(option.id);
      }}
      className="flex flex-col items-start gap-2"
    >
      <Label className={isLabelHidden ? 'sr-only' : 'font-strong'}>{label}</Label>
      <div className="flex max-w-full flex-wrap gap-2">
        {options.map((option) => (
          <RadioField key={option.id} value={option.id}>
            <RadioButton className="border-outline data-hovered:border-ink data-selected:border-ink data-selected:bg-ink data-selected:text-paper data-selected:font-strong rounded-control min-h-touch flex min-w-touch cursor-pointer items-center justify-center border px-4 transition-colors data-focus-visible:outline-2 data-focus-visible:outline-offset-3">
              {option.label}
            </RadioButton>
          </RadioField>
        ))}
      </div>
    </RadioGroup>
  );
}
