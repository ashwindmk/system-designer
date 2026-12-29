import { type ReactElement, useId, useState } from 'react';
import type { CodeContents } from '../../domain/edit/details';
import { formatJson } from '../../domain/edit/formatJson';
import { type CodeNode, type FormatNode, MAX_LABEL_LENGTH } from '../../domain/model/diagram';
import {
  CODE_LANGUAGES,
  FORMAT_LANGUAGES,
  LANGUAGE_LABELS,
  type Language,
} from '../../domain/model/languages';
import { Modal } from '../Modal';
import type { Palette } from '../shapes/palette';
import { CodeField } from './CodeField';

interface CodeDialogProps {
  readonly block: FormatNode | CodeNode;
  readonly palette: Palette;
  readonly onSave: (code: CodeContents) => void;
  readonly onCancel: () => void;
}

/** Edits a Format or Code block. */
export function CodeDialog({ block, palette, onSave, onCancel }: CodeDialogProps): ReactElement {
  const [label, setLabel] = useState(block.label);
  const [language, setLanguage] = useState<Language>(block.language);
  const [text, setText] = useState(block.text);
  const hintId = useId();
  const languages: readonly Language[] =
    block.type === 'format' ? FORMAT_LANGUAGES : CODE_LANGUAGES;
  const problem = language === 'json' ? formatJson(text).problem : null;
  const save = (): void => onSave({ label, language, text });

  return (
    <Modal
      title={block.type === 'format' ? 'Edit format' : 'Edit code'}
      onClose={onCancel}
      onSave={save}
    >
      <label className="field">
        Title
        <input
          value={label}
          maxLength={MAX_LABEL_LENGTH}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <label className="field">
        Language
        <select
          value={language}
          onChange={(event) => {
            const next = languages.find((option) => option === event.target.value);
            if (next) setLanguage(next);
          }}
        >
          {languages.map((option) => (
            <option key={option} value={option}>
              {LANGUAGE_LABELS[option]}
            </option>
          ))}
        </select>
      </label>
      <CodeField
        label="Content"
        text={text}
        language={language}
        palette={palette}
        hintId={hintId}
        onChange={setText}
      />
      <p className="code-status" role="status">
        {language === 'json' &&
          (problem === null ? 'Tidied when saved.' : `Not valid JSON, kept as typed: ${problem}`)}
      </p>
      <p className="code-status" id={hintId}>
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
