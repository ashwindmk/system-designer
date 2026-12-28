import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { type KeyboardEvent, type ReactElement, useEffect, useRef, useState } from 'react';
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
import { ToolButton } from './ToolButton';

const KEY_LABELS: Readonly<Record<ColumnKey, string>> = {
  none: 'No key',
  primary: 'PK',
  foreign: 'FK',
  both: 'PK, FK',
};

/** `id` keeps fields and focus with their column when columns are reordered. */
type Row = Column & { readonly id: number };

interface TableDialogProps {
  readonly table: TableContents;
  readonly onSave: (table: TableContents) => void;
  readonly onCancel: () => void;
}

export function TableDialog({ table, onSave, onCancel }: TableDialogProps): ReactElement {
  const [label, setLabel] = useState(table.label);
  const [rows, setRows] = useState<readonly Row[]>(() =>
    table.columns.map((column, id) => ({ ...column, id })),
  );
  const nextId = useRef(table.columns.length);
  const nameInput = useRef<HTMLInputElement>(null);
  const newRowInput = useRef<HTMLInputElement>(null);
  const [newRow, setNewRow] = useState<number | null>(null);

  useEffect(() => nameInput.current?.select(), []);
  useEffect(() => {
    if (newRow !== null) newRowInput.current?.focus();
  }, [newRow]);

  const save = (): void =>
    onSave({ label, columns: rows.map(({ name, dataType, key }) => ({ name, dataType, key })) });

  const update = (id: number, change: Partial<Column>): void =>
    setRows(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  const move = (index: number, by: -1 | 1): void => {
    const next = [...rows];
    next.splice(index + by, 0, ...next.splice(index, 1));
    setRows(next);
  };

  const add = (): void => {
    const id = nextId.current++;
    setRows([...rows, { id, name: '', dataType: '', key: 'none' }]);
    setNewRow(id);
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      save();
    }
  };

  return (
    <Modal title="Edit table" onClose={onCancel} onPressOutside={save}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: catches a shortcut from the fields inside */}
      <div onKeyDown={handleKeyDown}>
        <label className="field">
          Table name
          <input
            ref={nameInput}
            value={label}
            maxLength={MAX_LABEL_LENGTH}
            onChange={(event) => setLabel(event.target.value)}
          />
        </label>
        <ul className="column-list" aria-label="Columns">
          {rows.map(({ id, name, dataType, key }, index) => {
            const title = name || `column ${index + 1}`;
            return (
              <li key={id}>
                <input
                  ref={id === newRow ? newRowInput : undefined}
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
                <ToolButton
                  icon={ArrowUp}
                  label={`Move ${title} up`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                />
                <ToolButton
                  icon={ArrowDown}
                  label={`Move ${title} down`}
                  disabled={index === rows.length - 1}
                  onClick={() => move(index, 1)}
                />
                <ToolButton
                  icon={Trash2}
                  label={`Remove ${title}`}
                  onClick={() => setRows(rows.filter((row) => row.id !== id))}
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
            onClick={add}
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
      </div>
    </Modal>
  );
}
