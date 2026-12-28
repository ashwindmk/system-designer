import type { ReactElement } from 'react';
import type { DocumentSession, SaveState } from './DocumentSession';

interface SaveNoticeProps {
  readonly save: SaveState;
  readonly session: DocumentSession;
  readonly onSaveBackup: () => void;
}

function message(save: SaveState): string | null {
  switch (save.kind) {
    case 'failed':
      return save.error.kind === 'quotaExceeded'
        ? 'Not saved: the browser’s storage is full. Delete old diagrams, or save a backup file.'
        : 'Not saved: the browser is blocking storage. Save a backup file to keep your work.';
    case 'conflict':
      return 'This diagram was changed in another tab. Saving is paused here.';
    case 'deletedElsewhere':
      return 'This diagram was deleted in another tab. Saving is paused here.';
    case 'outdated':
      return 'This diagram was saved by a newer version of the app. Reload to open it.';
    default:
      return null;
  }
}

/** Stays visible for as long as changes cannot be saved. */
export function SaveNotice({ save, session, onSaveBackup }: SaveNoticeProps): ReactElement | null {
  const text = message(save);
  if (text === null) return null;
  const canKeepCopy =
    save.kind === 'conflict' ||
    save.kind === 'deletedElsewhere' ||
    (save.kind === 'outdated' && session.getSnapshot().id !== null);
  return (
    <div className="notice" role="alert">
      <p>{text}</p>
      {save.kind === 'failed' && (
        <>
          <button type="button" className="button" onClick={onSaveBackup}>
            Save backup file
          </button>
          <button type="button" className="button" onClick={() => void session.flush()}>
            Try again
          </button>
        </>
      )}
      {save.kind === 'conflict' && (
        <button type="button" className="button" onClick={() => void session.loadOtherVersion()}>
          Load other version
        </button>
      )}
      {save.kind === 'outdated' && (
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      )}
      {canKeepCopy && (
        <button type="button" className="button" onClick={() => void session.keepAsCopy()}>
          Keep mine as a copy
        </button>
      )}
    </div>
  );
}
