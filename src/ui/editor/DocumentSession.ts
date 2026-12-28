import type { DiagramId } from '../../domain/model/diagram';
import type { Backup } from '../../domain/ports/BackupCodec';
import type {
  DiagramRepository,
  SaveError,
  StorageError,
  StoredDiagram,
} from '../../domain/ports/DiagramRepository';
import type { SettingsStore } from '../../domain/ports/SettingsStore';
import { Observable } from '../Observable';
import type { EditorViewModel } from './EditorViewModel';

export type SaveState =
  | { readonly kind: 'saved' }
  | { readonly kind: 'pending' }
  | { readonly kind: 'saving' }
  | { readonly kind: 'failed'; readonly error: StorageError }
  | { readonly kind: 'conflict' }
  | { readonly kind: 'deletedElsewhere' }
  /** The stored diagram needs a newer version of the app, which a reload brings. */
  | { readonly kind: 'outdated' };

export interface SessionState {
  /** Null while the diagram exists only in memory, because the browser refused to store it. */
  readonly id: DiagramId | null;
  readonly name: string;
  readonly save: SaveState;
  /** Changes whenever other content is opened, so the canvas can start fresh. */
  readonly viewKey: number;
}

export const SAVE_DELAY_MS = 500;
export const UNTITLED = 'Untitled';

const toSaveState = (error: SaveError): SaveState => {
  if (error.kind === 'conflict') return { kind: 'conflict' };
  if (error.kind === 'notFound') return { kind: 'deletedElsewhere' };
  if (error.kind === 'newerVersion') return { kind: 'outdated' };
  return { kind: 'failed', error };
};

/** Ties the editor to its stored diagram: autosave, and conflicts with other tabs. */
export class DocumentSession extends Observable<SessionState> {
  private revision = 0;
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inFlight: Promise<void> | null = null;

  constructor(
    private readonly editor: EditorViewModel,
    private readonly repository: DiagramRepository,
    private readonly settings: SettingsStore,
  ) {
    super({ id: null, name: UNTITLED, save: { kind: 'saved' }, viewKey: 0 });
    editor.onContentChange(() => this.contentChanged());
    repository.onExternalChange((id) => {
      if (id === this.getSnapshot().id) void this.checkOtherTab(id);
    });
  }

  /** Shows a stored diagram. Unsaved changes to the previous one are dropped: `flush` first. */
  show(diagram: StoredDiagram): void {
    this.reset();
    this.editor.open(diagram.content);
    this.attach(diagram);
    this.setState({ viewKey: this.getSnapshot().viewKey + 1 });
  }

  /** Works in memory after the browser refused to store anything. */
  continueUnsaved(error: StorageError): void {
    this.dirty = true;
    this.setState({ save: toSaveState(error) });
  }

  /** Shows an empty diagram, because the stored one needs a newer version of the app. */
  waitForReload(): void {
    this.setState({ save: { kind: 'outdated' } });
  }

  toBackup(): Backup {
    return { name: this.getSnapshot().name, content: this.editor.getSnapshot().content };
  }

  /** Saves now. True when nothing is left unsaved. */
  async flush(): Promise<boolean> {
    this.cancelTimer();
    await this.inFlight;
    while (this.dirty && !this.isDetached()) {
      await this.saveOnce();
      if (this.getSnapshot().save.kind === 'failed') return false;
    }
    // Without an ID there is no stored version that the screen could differ from.
    return !this.dirty && (!this.isDetached() || this.getSnapshot().id === null);
  }

  async rename(name: string): Promise<void> {
    const { id } = this.getSnapshot();
    if (id !== null) {
      const result = await this.repository.rename(id, name);
      if (!result.ok) {
        this.setState({ save: toSaveState(result.error) });
        return;
      }
    }
    this.setState({ name });
  }

  async loadOtherVersion(): Promise<void> {
    const { id } = this.getSnapshot();
    if (id === null) return;
    const result = await this.repository.load(id);
    if (result.ok) this.show(result.value);
    else this.setState({ save: toSaveState(result.error) });
  }

  /** Stores the diagram on screen as a new one and carries on with that. Undo history is kept. */
  async keepAsCopy(): Promise<void> {
    const { content } = this.editor.getSnapshot();
    const result = await this.repository.create(`${this.getSnapshot().name} (copy)`, content);
    if (!result.ok) {
      this.setState({ save: toSaveState(result.error) });
      return;
    }
    this.reset();
    this.attach(result.value);
    // Edits made while the copy was being stored still need saving.
    if (this.editor.getSnapshot().content !== content) this.contentChanged();
  }

  private attach({ id, name, revision }: StoredDiagram): void {
    this.revision = revision;
    this.settings.setLastOpened(id);
    this.setState({ id, name, save: { kind: 'saved' } });
  }

  private reset(): void {
    this.cancelTimer();
    this.dirty = false;
  }

  private cancelTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  /** True when saving has to wait for a decision by the user. */
  private isDetached(): boolean {
    const { kind } = this.getSnapshot().save;
    return kind === 'conflict' || kind === 'deletedElsewhere' || kind === 'outdated';
  }

  private contentChanged(): void {
    this.dirty = true;
    if (this.isDetached() || this.inFlight) return;
    this.setState({ save: { kind: 'pending' } });
    // Not restarted by later edits, so continuous editing still gets saved.
    this.timer ??= setTimeout(() => {
      this.timer = null;
      void this.saveOnce();
    }, SAVE_DELAY_MS);
  }

  private saveOnce(): Promise<void> {
    this.inFlight ??= this.store().finally(() => {
      this.inFlight = null;
      const { kind } = this.getSnapshot().save;
      if (this.dirty && kind === 'saved') this.contentChanged();
    });
    return this.inFlight;
  }

  private async store(): Promise<void> {
    const { id, name } = this.getSnapshot();
    const { content } = this.editor.getSnapshot();
    this.dirty = false;
    this.setState({ save: { kind: 'saving' } });

    if (id === null) {
      const result = await this.repository.create(name, content);
      if (result.ok) this.attach(result.value);
      else this.saveFailed(result.error);
      return;
    }
    const result = await this.repository.save(id, content, this.revision);
    if (result.ok) {
      this.revision = result.value.revision;
      this.setState({ save: { kind: 'saved' } });
    } else {
      this.saveFailed(result.error);
    }
  }

  private saveFailed(error: SaveError): void {
    this.dirty = true;
    this.setState({ save: toSaveState(error) });
  }

  private async checkOtherTab(id: DiagramId): Promise<void> {
    const result = await this.repository.load(id);
    const { id: current, save } = this.getSnapshot();
    // A save in progress finds out about a conflict by itself.
    if (current !== id || save.kind === 'saving') return;
    if (!result.ok) {
      const { kind } = result.error;
      if (kind === 'notFound' || kind === 'newerVersion') {
        this.cancelTimer();
        this.setState({ save: toSaveState(result.error) });
      }
      return;
    }
    if (result.value.revision <= this.revision) {
      this.setState({ name: result.value.name });
      return;
    }
    const { canUndo, canRedo } = this.editor.getSnapshot();
    if (canUndo || canRedo) {
      this.cancelTimer();
      this.setState({ save: { kind: 'conflict' } });
    } else {
      this.show(result.value);
    }
  }
}
