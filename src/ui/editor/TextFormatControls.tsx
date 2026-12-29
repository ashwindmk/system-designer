import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import type { ReactElement } from 'react';
import type { TextFormat } from '../../domain/edit/details';
import {
  TEXT_STYLES,
  type TextAlign,
  type TextNode,
  type TextStyle,
} from '../../domain/model/diagram';
import { ToolButton } from './ToolButton';

const STYLE_LABELS: Readonly<Record<TextStyle, string>> = {
  regular: 'Regular',
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  h4: 'Heading 4',
  h5: 'Heading 5',
};

const ALIGN_BUTTONS = [
  { align: 'left', icon: AlignLeft, label: 'Align left' },
  { align: 'center', icon: AlignCenter, label: 'Align centre' },
  { align: 'right', icon: AlignRight, label: 'Align right' },
] as const;

interface TextFormatControlsProps {
  readonly texts: readonly TextNode[];
  readonly onChange: (format: TextFormat) => void;
}

/** Shows the style and alignment that all of the texts have, or none when they differ. */
export function TextFormatControls({ texts, onChange }: TextFormatControlsProps): ReactElement {
  const style = TEXT_STYLES.find((option) => texts.every((text) => text.style === option));
  const isAligned = (align: TextAlign): boolean => texts.every((text) => text.align === align);
  return (
    <>
      <select
        className="text-style"
        aria-label="Text style"
        value={style ?? ''}
        onChange={(event) => {
          const next = TEXT_STYLES.find((option) => option === event.target.value);
          if (next) onChange({ style: next });
        }}
      >
        {!style && (
          <option value="" disabled>
            Mixed
          </option>
        )}
        {TEXT_STYLES.map((option) => (
          <option key={option} value={option}>
            {STYLE_LABELS[option]}
          </option>
        ))}
      </select>
      {ALIGN_BUTTONS.map(({ align, icon, label }) => (
        <ToolButton
          key={align}
          icon={icon}
          label={label}
          pressed={isAligned(align)}
          onClick={() => onChange({ align })}
        />
      ))}
    </>
  );
}
