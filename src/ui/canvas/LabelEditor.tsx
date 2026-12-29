import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  useEffect,
  useRef,
} from 'react';
import { MAX_LABEL_LENGTH } from '../../domain/model/diagram';

interface LabelEditorProps {
  readonly label: string;
  readonly style?: CSSProperties | undefined;
  readonly onFinish: (label: string) => void;
  readonly onCancel: () => void;
}

export function LabelEditor({ label, style, onFinish, onCancel }: LabelEditorProps): ReactElement {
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
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(event.currentTarget.value);
    } else if (event.key === 'Escape') {
      closed.current = true;
      onCancel();
    }
  };

  return (
    <textarea
      ref={input}
      className="label-editor nodrag nopan nowheel"
      aria-label="Label"
      style={style}
      defaultValue={label}
      maxLength={MAX_LABEL_LENGTH}
      rows={2}
      onKeyDown={handleKeyDown}
      onBlur={(event) => finish(event.currentTarget.value)}
    />
  );
}
