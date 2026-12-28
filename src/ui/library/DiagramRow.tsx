import { Pencil, Trash2 } from 'lucide-react';
import { type ReactElement, type SyntheticEvent, useState } from 'react';
import type { DiagramSummary } from '../../domain/ports/DiagramRepository';

const MAX_NAME_LENGTH = 100;

const formatDate = (time: number): string =>
  new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

interface DiagramRowProps {
  readonly diagram: DiagramSummary;
  readonly isOpen: boolean;
  readonly onOpen: () => void;
  readonly onRename: (name: string) => void;
  readonly onDelete: () => void;
}

export function DiagramRow(props: DiagramRowProps): ReactElement {
  const { diagram, isOpen, onOpen, onRename, onDelete } = props;
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view');
  const { name } = diagram;

  if (mode === 'rename') {
    const submit = (event: SyntheticEvent<HTMLFormElement>): void => {
      event.preventDefault();
      onRename(String(new FormData(event.currentTarget).get('name') ?? ''));
      setMode('view');
    };
    return (
      <li>
        <form onSubmit={submit}>
          <input
            name="name"
            aria-label="Diagram name"
            defaultValue={name}
            maxLength={MAX_NAME_LENGTH}
            // biome-ignore lint/a11y/noAutofocus: the user just asked to edit this field
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
          />
          <button type="submit" className="button primary">
            Rename
          </button>
          <button type="button" className="button" onClick={() => setMode('view')}>
            Cancel
          </button>
        </form>
      </li>
    );
  }

  if (mode === 'delete') {
    return (
      <li>
        <p role="alert">Delete “{name}”? This cannot be undone.</p>
        <button type="button" className="button danger" onClick={onDelete}>
          Delete
        </button>
        <button type="button" className="button" onClick={() => setMode('view')}>
          Cancel
        </button>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        className="button diagram-open"
        aria-current={isOpen ? 'true' : undefined}
        onClick={onOpen}
      >
        <span className="diagram-name">{name}</span>
        <span className="diagram-date">{isOpen ? 'Open now' : formatDate(diagram.updatedAt)}</span>
      </button>
      <button
        type="button"
        className="button"
        aria-label={`Rename ${name}`}
        title="Rename"
        onClick={() => setMode('rename')}
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="button"
        aria-label={`Delete ${name}`}
        title="Delete"
        onClick={() => setMode('delete')}
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </li>
  );
}
