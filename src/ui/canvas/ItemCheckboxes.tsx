import type { ReactElement } from 'react';
import type { RequirementsNode } from '../../domain/model/diagram';
import { PADDING } from '../shapes/contentBlock';
import { CHECKBOX_SIZE, layOutItems } from '../shapes/RequirementsShape';
import type { MeasureText } from '../shapes/text';

/** Reaches a little beyond the drawn box, so it is easier to hit. */
const MARGIN = 4;

interface ItemCheckboxesProps {
  /** With its live size. */
  readonly node: RequirementsNode;
  readonly measure: MeasureText;
  readonly onToggle: (index: number) => void;
}

/** Invisible buttons over the drawn boxes. By keyboard, items are ticked in the editor instead. */
export function ItemCheckboxes({ node, measure, onToggle }: ItemCheckboxesProps): ReactElement {
  return (
    <>
      {layOutItems(node, measure).shown.map(({ item, index, middle }) => (
        // biome-ignore lint/a11y/useSemanticElements: the box itself is part of the drawing
        <button
          key={index}
          type="button"
          role="checkbox"
          className="item-checkbox nodrag nopan"
          aria-checked={item.done}
          aria-label={item.text}
          tabIndex={-1}
          style={{
            left: PADDING - MARGIN,
            top: middle - CHECKBOX_SIZE / 2 - MARGIN,
            width: CHECKBOX_SIZE + 2 * MARGIN,
            height: CHECKBOX_SIZE + 2 * MARGIN,
          }}
          onClick={() => onToggle(index)}
          // Otherwise a quick second click would open the editor.
          onDoubleClick={(event) => event.stopPropagation()}
        />
      ))}
    </>
  );
}
