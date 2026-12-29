import { type ReactElement, useEffect, useId, useState, useSyncExternalStore } from 'react';
import type { DrawingContents } from '../../domain/edit/details';
import { MAX_LABEL_LENGTH, type MermaidNode } from '../../domain/model/diagram';
import type { DrawError } from '../../domain/ports/DiagramDrawer';
import { Modal } from '../Modal';
import { recolour } from '../shapes/mermaidColours';
import { LIGHT_PALETTE, type Palette } from '../shapes/palette';
import { CodeField } from './CodeField';
import type { DrawingPreview } from './DrawingPreview';

const EXAMPLE = `sequenceDiagram
  Client->>API: POST /orders
  API->>Database: Save order
  API-->>Client: 201 Created`;

const messageOf = (error: DrawError): string => {
  switch (error.kind) {
    case 'unavailable':
      return 'Mermaid could not be loaded. Check your connection.';
    case 'tooLarge':
      return 'This drawing is too large. Split it into several blocks.';
    case 'invalid':
      return error.message;
  }
};

interface MermaidDialogProps {
  /** The block to change, or null to add one. */
  readonly block: MermaidNode | null;
  readonly palette: Palette;
  readonly createPreview: () => DrawingPreview;
  readonly onSave: (contents: DrawingContents) => void;
  readonly onCancel: () => void;
}

export function MermaidDialog(props: MermaidDialogProps): ReactElement {
  const { block, palette, createPreview, onSave, onCancel } = props;
  const [label, setLabel] = useState(block?.label ?? '');
  const [text, setText] = useState(block?.text ?? EXAMPLE);
  const [preview] = useState(createPreview);
  const { drawing, error } = useSyncExternalStore(preview.subscribe, preview.getSnapshot);
  const hintId = useId();
  const source = drawing?.picture.source ?? block?.source;
  const themed = source === undefined ? null : recolour(source, palette);
  const background = (themed ? palette : LIGHT_PALETTE).canvas;
  const finished = drawing?.text === text && error === null ? drawing : null;
  const save = (): void => {
    if (finished) onSave({ label, ...finished });
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: later texts are drawn as they are typed
  useEffect(() => void preview.draw(text), [preview]);

  return (
    <Modal title={block ? 'Edit Mermaid' : 'Add Mermaid'} onClose={onCancel} onSave={save}>
      <label className="field">
        Title
        <input
          value={label}
          maxLength={MAX_LABEL_LENGTH}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <div className="drawing-editor">
        <CodeField
          label="Mermaid text"
          text={text}
          language={null}
          palette={palette}
          hintId={hintId}
          onChange={(next) => {
            setText(next);
            preview.change(next);
          }}
        />
        <div className="drawing-preview" style={source ? { background } : undefined}>
          {source ? <img src={themed ?? source} alt="Preview" /> : !error && 'Loading…'}
        </div>
      </div>
      <p className="code-status drawing-error" role="status">
        {error && messageOf(error)}
      </p>
      {error?.kind === 'unavailable' && (
        <button type="button" className="button" onClick={() => void preview.draw(text)}>
          Try again
        </button>
      )}
      <p className="code-status" id={hintId}>
        Tab indents. Shift+Tab leaves the field.
      </p>
      <div className="modal-actions">
        <div className="toolbar-spacer" />
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="button primary" disabled={!finished} onClick={save}>
          Save
        </button>
      </div>
    </Modal>
  );
}
