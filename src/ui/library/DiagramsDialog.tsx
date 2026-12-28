import { FolderOpen, Plus } from 'lucide-react';
import { type ChangeEvent, type ReactElement, useRef, useSyncExternalStore } from 'react';
import type { DiagramId } from '../../domain/model/diagram';
import { Modal } from '../Modal';
import { DiagramRow } from './DiagramRow';
import type { FileError, LibraryViewModel } from './LibraryViewModel';

interface DiagramsDialogProps {
  readonly library: LibraryViewModel;
  readonly openId: DiagramId | null;
  readonly onClose: () => void;
}

function fileMessage(error: FileError): string {
  switch (error.kind) {
    case 'tooLarge':
      return 'This file is too large to be a System Designer diagram.';
    case 'notJson':
      return 'This file is not a System Designer backup.';
    case 'newerVersion':
      return 'This file was saved by a newer version of System Designer. Reload the page to update.';
    case 'invalid':
      return `This file is damaged or not a System Designer backup (problem at “${error.path}”).`;
  }
}

export function DiagramsDialog(props: DiagramsDialogProps): ReactElement {
  const { library, openId, onClose } = props;
  const fileInput = useRef<HTMLInputElement>(null);
  const { diagrams, error, fileError } = useSyncExternalStore(
    library.subscribe,
    library.getSnapshot,
  );

  const closeAfter = (action: Promise<void>): void => {
    void action.then(onClose);
  };

  const openFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const opened = await library.openBackup(file);
    input.value = ''; // Lets the same file be chosen again after an error.
    if (opened) onClose();
  };

  return (
    <Modal title="Diagrams" onClose={onClose}>
      <div className="modal-actions">
        <button
          type="button"
          className="button primary"
          onClick={() => closeAfter(library.create())}
        >
          <Plus size={16} aria-hidden="true" />
          New diagram
        </button>
        <button type="button" className="button" onClick={() => fileInput.current?.click()}>
          <FolderOpen size={16} aria-hidden="true" />
          Open backup file
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label="Backup file"
          hidden
          onChange={(event) => void openFile(event)}
        />
      </div>
      {error && (
        <p role="alert" className="error">
          {error.kind === 'newerVersion'
            ? 'This diagram was saved by a newer version of the app. Reload the page to open it.'
            : 'This browser is not letting the app read or change stored diagrams.'}
        </p>
      )}
      {fileError && (
        <p role="alert" className="error">
          {fileMessage(fileError)}
        </p>
      )}
      <ul className="diagram-list">
        {diagrams.map((diagram) => (
          <DiagramRow
            key={diagram.id}
            diagram={diagram}
            isOpen={diagram.id === openId}
            onOpen={() => closeAfter(library.open(diagram.id))}
            onRename={(name) => void library.rename(diagram.id, name)}
            onDelete={() => void library.delete(diagram.id)}
          />
        ))}
      </ul>
    </Modal>
  );
}
