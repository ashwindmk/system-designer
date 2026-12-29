import { type KeyboardEvent, type ReactElement, useEffect, useRef } from 'react';
import { MAX_CODE_LENGTH } from '../../domain/model/diagram';
import type { Language } from '../../domain/model/languages';
import { highlight } from '../shapes/highlight';
import type { Palette } from '../shapes/palette';

interface CodeFieldProps {
  readonly label: string;
  readonly text: string;
  /** Null for text without colours. */
  readonly language: Language | null;
  readonly palette: Palette;
  readonly hintId: string;
  readonly onChange: (text: string) => void;
}

function indentWithTab(event: KeyboardEvent): void {
  if (event.key !== 'Tab' || event.shiftKey) return;
  event.preventDefault();
  // Deprecated, but the only way to insert text that the field's own undo knows about.
  document.execCommand('insertText', false, '  ');
}

const linesOf = (text: string, language: Language | null): ReturnType<typeof highlight> =>
  language
    ? highlight(text, language)
    : text.split('\n').map((line) => [{ kind: 'plain', text: line }]);

/** A text field cannot colour its text, so its letters are invisible and lie on a coloured copy. */
export function CodeField(props: CodeFieldProps): ReactElement {
  const { label, text, language, palette, hintId, onChange } = props;
  const field = useRef<HTMLTextAreaElement>(null);
  const copy = useRef<HTMLPreElement>(null);

  useEffect(() => field.current?.focus(), []);

  // Moved instead of scrolled: without scrollbars of its own, the copy could not scroll as far.
  const followScroll = (): void => {
    if (!field.current || !copy.current) return;
    const { scrollLeft, scrollTop } = field.current;
    copy.current.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`;
  };

  return (
    <label className="field">
      {label}
      <div className="code-field">
        <div className="code-colours" aria-hidden="true">
          <pre ref={copy}>
            {linesOf(text, language).map((line, row) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines have no identity and no state
              <div key={row}>
                {line.map(({ kind, text: part }, index) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: parts have no identity and no state
                  <span key={index} style={{ color: palette.code[kind] }}>
                    {part}
                  </span>
                ))}
              </div>
            ))}
          </pre>
        </div>
        <textarea
          ref={field}
          className="code-text"
          value={text}
          rows={12}
          maxLength={MAX_CODE_LENGTH}
          spellCheck={false}
          aria-describedby={hintId}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={indentWithTab}
          onScroll={followScroll}
        />
      </div>
    </label>
  );
}
