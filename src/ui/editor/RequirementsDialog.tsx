import { Plus } from 'lucide-react';
import { type KeyboardEvent, type ReactElement, useEffect, useRef, useState } from 'react';
import type { RequirementsContents } from '../../domain/edit/details';
import { MAX_ITEMS, MAX_LABEL_LENGTH, type Requirement } from '../../domain/model/diagram';
import { Modal } from '../Modal';
import { RowButtons } from './RowButtons';
import { useRows } from './useRows';

const EMPTY_ITEM: Requirement = { text: '', done: false };

interface RequirementsDialogProps {
  readonly requirements: RequirementsContents;
  readonly onSave: (requirements: RequirementsContents) => void;
  readonly onCancel: () => void;
}

export function RequirementsDialog(props: RequirementsDialogProps): ReactElement {
  const { requirements, onSave, onCancel } = props;
  const [label, setLabel] = useState(requirements.label);
  const { rows, newRowInput, isNew, update, move, remove, insert } = useRows(requirements.items);
  const titleInput = useRef<HTMLInputElement>(null);
  const isFull = rows.length >= MAX_ITEMS;

  useEffect(() => titleInput.current?.select(), []);

  const save = (): void => onSave({ label, items: rows.map(({ text, done }) => ({ text, done })) });

  const addOnEnter = (event: KeyboardEvent, index: number): void => {
    // With Ctrl or Cmd, Enter saves. It also confirms text composed with an input method.
    if (event.key !== 'Enter' || event.ctrlKey || event.metaKey) return;
    if (event.nativeEvent.isComposing || isFull) return;
    event.preventDefault();
    insert(index + 1, EMPTY_ITEM);
  };

  return (
    <Modal title="Edit requirements" onClose={onCancel} onSave={save}>
      <label className="field">
        Title
        <input
          ref={titleInput}
          value={label}
          maxLength={MAX_LABEL_LENGTH}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <ol className="row-list requirement-rows" aria-label="Requirements">
        {rows.map(({ id, text, done }, index) => {
          const title = `requirement ${index + 1}`;
          return (
            <li key={id}>
              <input
                type="checkbox"
                aria-label={`Done: ${title}`}
                checked={done}
                onChange={(event) => update(id, { done: event.target.checked })}
              />
              <input
                ref={isNew(id) ? newRowInput : undefined}
                aria-label={`Text of ${title}`}
                placeholder="Requirement"
                value={text}
                maxLength={MAX_LABEL_LENGTH}
                onChange={(event) => update(id, { text: event.target.value })}
                onKeyDown={(event) => addOnEnter(event, index)}
              />
              <RowButtons
                title={title}
                isFirst={index === 0}
                isLast={index === rows.length - 1}
                onMove={(by) => move(index, by)}
                onRemove={() => remove(id)}
              />
            </li>
          );
        })}
      </ol>
      <div className="modal-actions">
        <button
          type="button"
          className="button"
          disabled={isFull}
          onClick={() => insert(rows.length, EMPTY_ITEM)}
        >
          <Plus size={16} aria-hidden="true" />
          Add requirement
        </button>
        <div className="toolbar-spacer" />
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="button primary" onClick={save}>
          Save
        </button>
      </div>
    </Modal>
  );
}
