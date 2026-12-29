import { Plus } from 'lucide-react';
import { type ReactElement, useEffect, useRef, useState } from 'react';
import type { TableContents } from '../../domain/edit/details';
import {
  COLUMN_KEYS,
  type Column,
  type ColumnKey,
  MAX_COLUMN_TEXT,
  MAX_COLUMNS,
  MAX_LABEL_LENGTH,
} from '../../domain/model/diagram';
import { Modal } from '../Modal';
import { RowButtons } from './RowButtons';
import { useRows } from './useRows';

const KEY_LABELS: Readonly<Record<ColumnKey, string>> = {
  none: 'No key',
  primary: 'PK',
  foreign: 'FK',
  both: 'PK, FK',
};

const EMPTY_COLUMN: Column = { name: '', dataType: '', key: 'none' };

interface TableDialogProps {
  readonly table: TableContents;
  readonly onSave: (table: TableContents) => void;
  readonly onCancel: () => void;
}

export function TableDialog({ table, onSave, onCancel }: TableDialogProps): ReactElement {
  const [label, setLabel] = useState(table.label);
  const { rows, newRowInput, isNew, update, move, remove, insert } = useRows(table.columns);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => nameInput.current?.select(), []);

  const save = (): void =>
    onSave({ label, columns: rows.map(({ name, dataType, key }) => ({ name, dataType, key })) });

  return (
    <Modal title="Edit table" onClose={onCancel} onSave={save}>
      <label className="field">
        Table name
        <input
          ref={nameInput}
          value={label}
          maxLength={MAX_LABEL_LENGTH}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <ul className="row-list column-rows" aria-label="Columns">
        {rows.map(({ id, name, dataType, key }, index) => {
          const title = name || `column ${index + 1}`;
          return (
            <li key={id}>
              <input
                ref={isNew(id) ? newRowInput : undefined}
                aria-label={`Name of column ${index + 1}`}
                placeholder="Name"
                value={name}
                maxLength={MAX_COLUMN_TEXT}
                onChange={(event) => update(id, { name: event.target.value })}
              />
              <input
                aria-label={`Type of ${title}`}
                placeholder="Type"
                value={dataType}
                maxLength={MAX_COLUMN_TEXT}
                onChange={(event) => update(id, { dataType: event.target.value })}
              />
              <select
                aria-label={`Key of ${title}`}
                value={key}
                onChange={(event) => {
                  const next = COLUMN_KEYS.find((option) => option === event.target.value);
                  if (next) update(id, { key: next });
                }}
              >
                {COLUMN_KEYS.map((option) => (
                  <option key={option} value={option}>
                    {KEY_LABELS[option]}
                  </option>
                ))}
              </select>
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
      </ul>
      <div className="modal-actions">
        <button
          type="button"
          className="button"
          disabled={rows.length >= MAX_COLUMNS}
          onClick={() => insert(rows.length, EMPTY_COLUMN)}
        >
          <Plus size={16} aria-hidden="true" />
          Add column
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
