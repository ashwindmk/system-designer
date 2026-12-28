import { type ReactElement, useSyncExternalStore } from 'react';
import type { EncodeError } from '../../domain/ports/ImageEncoder';
import { download } from '../download';
import { Modal } from '../Modal';
import type { ExportViewModel, ImageFormat } from './ExportViewModel';

const FORMATS: readonly { format: ImageFormat; label: string; hint: string }[] = [
  { format: 'png', label: 'PNG image', hint: 'For slides, chat and documents' },
  { format: 'svg', label: 'SVG image', hint: 'Sharp at any size, for web pages' },
  { format: 'pdf', label: 'PDF', hint: 'One page, sized to the diagram' },
];

const MESSAGES: Readonly<Record<EncodeError['kind'], string>> = {
  encodingFailed: 'The browser could not create this file. Try SVG instead.',
  pdfModuleUnavailable: 'PDF export could not be loaded. Check your connection and try again.',
};

interface ExportDialogProps {
  readonly exporter: ExportViewModel;
  readonly onSaveBackup: () => void;
  readonly onClose: () => void;
}

export function ExportDialog(props: ExportDialogProps): ReactElement {
  const { exporter, onSaveBackup, onClose } = props;
  const { busy, error } = useSyncExternalStore(exporter.subscribe, exporter.getSnapshot);

  const save = async (format: ImageFormat): Promise<void> => {
    const file = await exporter.export(format);
    if (file) download(file);
  };

  return (
    <Modal title="Export" onClose={onClose}>
      <ul className="export-list">
        {FORMATS.map(({ format, label, hint }) => (
          <li key={format}>
            <button
              type="button"
              className="button"
              disabled={busy}
              onClick={() => void save(format)}
            >
              <strong>{label}</strong>
              <span>{hint}</span>
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="button" onClick={onSaveBackup}>
            <strong>Backup file</strong>
            <span>The only format you can open and edit again</span>
          </button>
        </li>
      </ul>
      {error && (
        <p role="alert" className="error">
          {MESSAGES[error.kind]}
        </p>
      )}
    </Modal>
  );
}
