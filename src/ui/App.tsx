import { ChevronDown, Download, Moon, Sun } from 'lucide-react';
import {
  type ReactElement,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { isEmpty } from '../domain/model/diagram';
import { download } from './download';
import type { DocumentSession, SaveState } from './editor/DocumentSession';
import { EditorScreen } from './editor/EditorScreen';
import type { EditorViewModel } from './editor/EditorViewModel';
import { SaveNotice } from './editor/SaveNotice';
import { ToolButton } from './editor/ToolButton';
import type { ToolListViewModel } from './editor/ToolListViewModel';
import { ExportDialog } from './export/ExportDialog';
import type { ExportViewModel } from './export/ExportViewModel';
import { ConfirmLeaveDialog } from './library/ConfirmLeaveDialog';
import { DiagramsDialog } from './library/DiagramsDialog';
import type { LibraryViewModel } from './library/LibraryViewModel';
import { DARK_PALETTE, LIGHT_PALETTE } from './shapes/palette';
import type { MeasureText } from './shapes/text';
import type { ThemeViewModel } from './theme/ThemeViewModel';

const SAVE_LABELS: Readonly<Record<SaveState['kind'], string>> = {
  saved: 'Saved',
  pending: 'Saving…',
  saving: 'Saving…',
  failed: 'Not saved',
  conflict: 'Not saved',
  deletedElsewhere: 'Not saved',
  outdated: 'Not saved',
};

interface AppProps {
  readonly editor: EditorViewModel;
  readonly session: DocumentSession;
  readonly library: LibraryViewModel;
  readonly exporter: ExportViewModel;
  readonly theme: ThemeViewModel;
  readonly toolList: ToolListViewModel;
  readonly measure: MeasureText;
}

export function App(props: AppProps): ReactElement {
  const { editor, session, library, exporter, theme, toolList, measure } = props;
  const { content } = useSyncExternalStore(editor.subscribe, editor.getSnapshot);
  const { id, name, save, viewKey } = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const { confirmLeave } = useSyncExternalStore(library.subscribe, library.getSnapshot);
  const { isDark } = useSyncExternalStore(theme.subscribe, theme.getSnapshot);
  const [dialog, setDialog] = useState<'list' | 'export' | null>(null);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, [isDark]);

  useEffect(() => {
    document.title = `${name} – System Designer`;
  }, [name]);

  useEffect(() => {
    // The last reliable moment to save before a tab is closed.
    const saveWhenHidden = (): void => {
      if (document.visibilityState === 'hidden') void session.flush();
    };
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => document.removeEventListener('visibilitychange', saveWhenHidden);
  }, [session]);

  const openList = (): void => {
    library.clearFileError();
    void library.refresh();
    setDialog('list');
  };

  const openExport = (): void => {
    exporter.clearError();
    setDialog('export');
  };

  const saveBackup = (): void => download(library.toBackupFile());

  return (
    <>
      <EditorScreen
        editor={editor}
        toolList={toolList}
        diagramKey={String(viewKey)}
        palette={isDark ? DARK_PALETTE : LIGHT_PALETTE}
        measure={measure}
        toolbarStart={
          <div className="toolbar-group">
            <h1>
              <button type="button" className="button" title="All diagrams" onClick={openList}>
                <span className="diagram-title">{name}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
            </h1>
            <span className="save-state">{SAVE_LABELS[save.kind]}</span>
          </div>
        }
        toolbarEnd={
          <>
            <ToolButton
              icon={isDark ? Sun : Moon}
              label={isDark ? 'Use light theme' : 'Use dark theme'}
              onClick={() => theme.toggle()}
            />
            <ToolButton
              icon={Download}
              label="Export"
              disabled={isEmpty(content)}
              onClick={openExport}
            />
          </>
        }
        notice={<SaveNotice save={save} session={session} onSaveBackup={saveBackup} />}
      />
      {dialog === 'list' && (
        <DiagramsDialog library={library} openId={id} onClose={() => setDialog(null)} />
      )}
      {dialog === 'export' && (
        <ExportDialog
          exporter={exporter}
          onSaveBackup={saveBackup}
          onClose={() => setDialog(null)}
        />
      )}
      {confirmLeave && (
        <ConfirmLeaveDialog
          onStay={() => library.stay()}
          onLeave={() => void library.leaveAnyway()}
        />
      )}
    </>
  );
}
