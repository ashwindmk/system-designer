import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import type { ReactElement } from 'react';
import type { TextAlign, TextNode } from '../../domain/model/diagram';
import { ToolButton } from './ToolButton';

const ALIGN_BUTTONS = [
  { align: 'left', icon: AlignLeft, label: 'Align left' },
  { align: 'center', icon: AlignCenter, label: 'Align centre' },
  { align: 'right', icon: AlignRight, label: 'Align right' },
] as const;

interface TextFormatControlsProps {
  readonly texts: readonly TextNode[];
  readonly onChange: (align: TextAlign) => void;
}

/** Shows the alignment that all of the texts have, or none when they differ. */
export function TextFormatControls({ texts, onChange }: TextFormatControlsProps): ReactElement {
  return (
    <>
      {ALIGN_BUTTONS.map(({ align, icon, label }) => (
        <ToolButton
          key={align}
          icon={icon}
          label={label}
          pressed={texts.every((text) => text.align === align)}
          onClick={() => onChange(align)}
        />
      ))}
    </>
  );
}
