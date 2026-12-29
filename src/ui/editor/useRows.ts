import { type RefObject, useEffect, useRef, useState } from 'react';

/** `id` keeps fields and focus with their row when rows are reordered. */
export type Row<T> = T & { readonly id: number };

export interface Rows<T> {
  readonly rows: readonly Row<T>[];
  /** For the first field of the row for which `isNew` is true, which then gets the focus. */
  readonly newRowInput: RefObject<HTMLInputElement | null>;
  readonly isNew: (id: number) => boolean;
  readonly update: (id: number, change: Partial<T>) => void;
  readonly move: (index: number, by: -1 | 1) => void;
  readonly remove: (id: number) => void;
  readonly insert: (index: number, row: T) => void;
}

/** The rows of a list being edited in a dialog. */
export function useRows<T extends object>(initial: readonly T[]): Rows<T> {
  const [rows, setRows] = useState<readonly Row<T>[]>(() =>
    initial.map((row, id) => ({ ...row, id })),
  );
  const nextId = useRef(initial.length);
  const newRowInput = useRef<HTMLInputElement>(null);
  const [newRow, setNewRow] = useState<number | null>(null);

  useEffect(() => {
    if (newRow !== null) newRowInput.current?.focus();
  }, [newRow]);

  return {
    rows,
    newRowInput,
    isNew: (id) => id === newRow,
    update: (id, change) =>
      setRows(rows.map((row) => (row.id === id ? { ...row, ...change } : row))),
    move: (index, by) => {
      const next = [...rows];
      next.splice(index + by, 0, ...next.splice(index, 1));
      setRows(next);
    },
    remove: (id) => setRows(rows.filter((row) => row.id !== id)),
    insert: (index, row) => {
      const id = nextId.current++;
      setRows([...rows.slice(0, index), { ...row, id }, ...rows.slice(index)]);
      setNewRow(id);
    },
  };
}
