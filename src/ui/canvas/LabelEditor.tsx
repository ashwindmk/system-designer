import { type KeyboardEvent, type ReactElement, useEffect, useId, useRef } from 'react';
import { MAX_LABEL_LENGTH, MAX_TEXT_LENGTH, type TextAlign } from '../../domain/model/diagram';

const MARKDOWN_HINT = '# heading  **bold**  *italic*  - list';

interface LabelEditorProps {
  readonly label: string;
  /** Enter starts a new line, and a hint shows what can be typed. */
  readonly markdown?: boolean;
  readonly align?: TextAlign | undefined;
  readonly onFinish: (label: string) => void;
  readonly onCancel: () => void;
}

export function LabelEditor(props: LabelEditorProps): ReactElement {
  const { label, markdown = false, align, onFinish, onCancel } = props;
  const hintId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  // Removing a focused field can fire blur, which must not save a cancelled edit.
  const closed = useRef(false);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const finish = (value: string): void => {
    if (closed.current) return;
    closed.current = true;
    onFinish(value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    event.stopPropagation();
    // Enter also confirms text composed with an input method, such as Japanese.
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter' && (!markdown || event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      finish(event.currentTarget.value);
    } else if (event.key === 'Escape') {
      closed.current = true;
      onCancel();
    }
  };

  return (
    <>
      <textarea
        ref={input}
        className="label-editor nodrag nopan nowheel"
        aria-label="Label"
        aria-describedby={markdown ? hintId : undefined}
        style={{ textAlign: align }}
        defaultValue={label}
        maxLength={markdown ? MAX_TEXT_LENGTH : MAX_LABEL_LENGTH}
        rows={markdown ? 4 : 2}
        onKeyDown={handleKeyDown}
        onBlur={(event) => finish(event.currentTarget.value)}
      />
      {markdown && (
        <p id={hintId} className="label-hint">
          {MARKDOWN_HINT}
        </p>
      )}
    </>
  );
}
