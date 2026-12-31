import { BackupCodecJson } from '../data/backup/BackupCodecJson';
import { DiagramDrawerMermaid } from '../data/diagram/DiagramDrawerMermaid';
import { ImageEncoderBrowser } from '../data/image/ImageEncoderBrowser';
import { ImageImporterBrowser } from '../data/image/ImageImporterBrowser';
import { DiagramRepositoryIndexedDb } from '../data/repository/DiagramRepositoryIndexedDb';
import { SettingsStoreLocal } from '../data/settings/SettingsStoreLocal';
import { DocumentSession } from '../ui/editor/DocumentSession';
import { EditorViewModel } from '../ui/editor/EditorViewModel';
import { ToolListViewModel } from '../ui/editor/ToolListViewModel';
import { ExportViewModel } from '../ui/export/ExportViewModel';
import { LibraryViewModel } from '../ui/library/LibraryViewModel';
import { createFittingSize } from '../ui/shapes/fittingSize';
import { mermaidColours } from '../ui/shapes/mermaidColours';
import { LIGHT_PALETTE } from '../ui/shapes/palette';
import { createBrowserMeasure, type MeasureText } from '../ui/shapes/text';
import { ThemeViewModel } from '../ui/theme/ThemeViewModel';

export interface Container {
  readonly editor: EditorViewModel;
  readonly session: DocumentSession;
  readonly library: LibraryViewModel;
  readonly exporter: ExportViewModel;
  readonly theme: ThemeViewModel;
  readonly toolList: ToolListViewModel;
  readonly measure: MeasureText;
}

export function createContainer(): Container {
  const newId = (): string => crypto.randomUUID();
  const settings = new SettingsStoreLocal(() => window.localStorage);
  const repository = new DiagramRepositoryIndexedDb(
    new BroadcastChannel('system-designer'),
    newId,
    Date.now,
  );
  const measure = createBrowserMeasure();
  const editor = new EditorViewModel(
    newId,
    createFittingSize(measure),
    new ImageImporterBrowser(),
    new DiagramDrawerMermaid(mermaidColours(LIGHT_PALETTE)),
  );
  const session = new DocumentSession(editor, repository, settings);
  const library = new LibraryViewModel(session, repository, settings, new BackupCodecJson());
  const exporter = new ExportViewModel(session, new ImageEncoderBrowser(), measure);
  const theme = new ThemeViewModel(settings, matchMedia('(prefers-color-scheme: dark)'));
  const toolList = new ToolListViewModel(settings);
  return { editor, session, library, exporter, theme, toolList, measure };
}
