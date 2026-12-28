import type { ReactElement } from 'react';
import { Modal } from '../Modal';

interface ConfirmLeaveDialogProps {
  readonly onStay: () => void;
  readonly onLeave: () => void;
}

export function ConfirmLeaveDialog({ onStay, onLeave }: ConfirmLeaveDialogProps): ReactElement {
  return (
    <Modal title="Leave without saving?" onClose={onStay}>
      <p>The latest changes to this diagram are not saved and will be lost.</p>
      <div className="modal-actions">
        <button type="button" className="button primary" onClick={onStay}>
          Stay
        </button>
        <button type="button" className="button danger" onClick={onLeave}>
          Leave and lose changes
        </button>
      </div>
    </Modal>
  );
}
