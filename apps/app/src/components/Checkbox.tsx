import type { ReactNode } from 'react';
import { CheckboxButton, CheckboxField, Text } from 'react-aria-components';
import { Icon } from './Icon.tsx';

interface CheckboxProps {
  children: ReactNode;
  description?: ReactNode;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
}

/** Uma escolha de sim ou não. Para mais opções, usa `SegmentedControl`. */
export function Checkbox({ children, description, isSelected, onChange }: CheckboxProps) {
  return (
    <CheckboxField isSelected={isSelected} onChange={onChange}>
      <CheckboxButton className="group rounded-control min-h-touch flex cursor-pointer items-center gap-3 data-focus-visible:outline-2 data-focus-visible:outline-offset-3">
        <span className="border-outline group-data-hovered:border-ink group-data-selected:border-ink group-data-selected:bg-ink text-paper rounded-control flex size-6 shrink-0 items-center justify-center border-2 transition-colors">
          <span className="opacity-0 group-data-selected:opacity-100">
            <Icon name="correct" size="small" />
          </span>
        </span>
        <span>{children}</span>
      </CheckboxButton>
      {description && (
        <Text slot="description" className="text-note text-ink-soft block pl-9">
          {description}
        </Text>
      )}
    </CheckboxField>
  );
}
