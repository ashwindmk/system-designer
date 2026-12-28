import { type KeyboardEvent, type ReactElement, useEffect, useId, useRef, useState } from 'react';
import type { JsonContents } from '../../domain/edit/details';
import { formatJson } from '../../domain/edit/formatJson';
import { MAX_JSON_LENGTH, MAX_LABEL_LENGTH } from '../../domain/model/diagram';
import { Modal } from '../Modal';

interface JsonDialogProps {
  readonly json: JsonContents;
  readonly onSave: (json: JsonContents) => void;
  readonly onCancel: () => void;
}

function indentWithTab(event: KeyboardEvent): void {
  if (event.key !== 'Tab' || event.shiftKey) return;
  event.preventDefault();
  // Deprecated, but the only way to insert text that the field's own undo knows about.
  document.execCommand('insertText', false, '  ');
}

export function JsonDialog({ json, onSave, onCancel }: JsonDialogProps): ReactElement {
  const [label, setLabel] = useState(json.label);
  const [text, setText] = useState(json.text);
  const textArea = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const { problem } = formatJson(text);
  const save = (): void => onSave({ label, text });

  useEffect(() => textArea.current?.focus(), []);

  return (
    <Modal title="Edit JSON" onClose={onCancel} onSave={save}>
      <label className="field">
        Title
        <input
          value={label}
          maxLength={MAX_LABEL_LENGTH}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <label className="field">
        JSON
        <textarea
          ref={textArea}
          className="json-text"
          value={text}
          rows={12}
          maxLength={MAX_JSON_LENGTH}
          spellCheck={false}
          aria-describedby={hintId}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={indentWithTab}
        />
      </label>
      <p className="json-status" role="status">
        {problem === null ? 'Tidied when saved.' : `Not valid JSON, kept as typed: ${problem}`}
      </p>
      <p className="json-status" id={hintId}>
        Tab indents. Shift+Tab leaves the field.
      </p>
      <div className="modal-actions">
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
