import { FolderOpen } from 'lucide-react';
import { type ChangeEvent, type ReactElement, useRef, useState } from 'react';
import type { ImportError } from '../../domain/ports/ImageImporter';
import { Modal } from '../Modal';

interface ImageDialogProps {
  /** Closes the dialog when it succeeds; otherwise gives the reason. */
  readonly onChoose: (file: Blob) => Promise<ImportError | null>;
  readonly onClose: () => void;
}

const MESSAGES: Readonly<Record<ImportError['kind'], string>> = {
  tooLarge: 'This file is over 10 MB. Choose a smaller one.',
  unsupportedType: 'This type of file is not supported. Choose a PNG, JPG, WebP or SVG file.',
  unreadable: 'This file is damaged or not a picture.',
};

export function ImageDialog({ onChoose, onClose }: ImageDialogProps): ReactElement {
  const fileInput = useRef<HTMLInputElement>(null);
  const [isReading, setIsReading] = useState(false);
  const [error, setError] = useState<ImportError | null>(null);

  const choose = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setIsReading(true);
    setError(null);
    const problem = await onChoose(file);
    input.value = ''; // Lets the same file be chosen again after an error.
    setError(problem);
    setIsReading(false);
  };

  return (
    <Modal title="Add an image" onClose={onClose}>
      <p>PNG, JPG, WebP or SVG, up to 10 MB. The picture stays in this browser.</p>
      <div className="modal-actions">
        <button
          type="button"
          className="button primary"
          disabled={isReading}
          onClick={() => fileInput.current?.click()}
        >
          <FolderOpen size={16} aria-hidden="true" />
          {isReading ? 'Reading…' : 'Choose a file'}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          aria-label="Image file"
          hidden
          onChange={(event) => void choose(event)}
        />
      </div>
      {error && (
        <p role="alert" className="error">
          {MESSAGES[error.kind]}
        </p>
      )}
    </Modal>
  );
}
