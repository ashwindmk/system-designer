import { X } from 'lucide-react';
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';

interface ModalProps {
  readonly title: string;
  readonly onClose: () => void;
  /** Called by pressing outside the dialog or Ctrl/Cmd+Enter, which otherwise do nothing. */
  readonly onSave?: () => void;
  readonly children: ReactNode;
}

/** A native modal dialog: it traps focus, closes on Escape and returns focus afterwards. */
export function Modal(props: ModalProps): ReactElement {
  const { title, onClose, onSave, children } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // A layout effect closes the dialog while it is still on the page, which returns focus.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDialogElement>): void => {
    // The area around a dialog counts as the dialog itself.
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < left || x > right || y < top || y > bottom) onSave?.();
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (!onSave || event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    onSave();
  };

  return (
    <dialog
      ref={dialog}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="button" aria-label="Close" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  );
}
