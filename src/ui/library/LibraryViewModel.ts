import { type DiagramContent, type DiagramId, EMPTY_CONTENT } from '../../domain/model/diagram';
import type { Result } from '../../domain/model/result';
import {
  type BackupCodec,
  type BackupError,
  MAX_BACKUP_BYTES,
} from '../../domain/ports/BackupCodec';
import type {
  DiagramRepository,
  DiagramSummary,
  StorageError,
  StoredDiagram,
} from '../../domain/ports/DiagramRepository';
import type { SettingsStore } from '../../domain/ports/SettingsStore';
import { type DocumentSession, UNTITLED } from '../editor/DocumentSession';
import { Observable } from '../Observable';

type Leave = () => Promise<void>;

export type FileError = BackupError | { readonly kind: 'tooLarge' };

export interface LibraryState {
  readonly diagrams: readonly DiagramSummary[];
  readonly error: StorageError | null;
  readonly fileError: FileError | null;
  /** Set while the user must choose between staying and losing unsaved changes. */
  readonly confirmLeave: Leave | null;
}

/** The list of stored diagrams, and moving between them. */
export class LibraryViewModel extends Observable<LibraryState> {
  constructor(
    private readonly session: DocumentSession,
    private readonly repository: DiagramRepository,
    private readonly settings: SettingsStore,
    private readonly codec: BackupCodec,
  ) {
    super({ diagrams: [], error: null, fileError: null, confirmLeave: null });
    repository.onExternalChange(() => void this.refresh());
  }

  /** Opens the last used diagram, else the newest, else a new one. */
  async start(): Promise<void> {
    await this.refresh();
    const { diagrams, error } = this.getSnapshot();
    if (error) {
      this.session.continueUnsaved(error);
      return;
    }
    const last = this.settings.lastOpened();
    const first = diagrams.find(({ id }) => id === last) ?? diagrams[0];
    if (!first) {
      await this.showNew();
      return;
    }
    await this.showStored(first.id);
    if (this.getSnapshot().error?.kind === 'newerVersion') this.session.waitForReload();
  }

  async refresh(): Promise<void> {
    const result = await this.repository.list();
    this.setState(result.ok ? { diagrams: result.value, error: null } : { error: result.error });
  }

  open(id: DiagramId): Promise<void> {
    if (id === this.session.getSnapshot().id) return Promise.resolve();
    return this.leave(() => this.showStored(id));
  }

  create(): Promise<void> {
    return this.leave(() => this.showNew());
  }

  /** Adds the diagram in a backup file to the list and opens it. False when the file is refused. */
  async openBackup(file: Blob): Promise<boolean> {
    this.setState({ fileError: null });
    if (file.size > MAX_BACKUP_BYTES) {
      this.setState({ fileError: { kind: 'tooLarge' } });
      return false;
    }
    const result = this.codec.decode(await file.text());
    if (!result.ok) {
      this.setState({ fileError: result.error });
      return false;
    }
    const { name, content } = result.value;
    await this.leave(() => this.showNew(name, content));
    return true;
  }

  toBackupFile(): File {
    const backup = this.session.toBackup();
    return new File([this.codec.encode(backup)], `${backup.name}.json`, {
      type: 'application/json',
    });
  }

  clearFileError(): void {
    this.setState({ fileError: null });
  }

  async rename(id: DiagramId, name: string): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (id === this.session.getSnapshot().id) await this.session.rename(trimmed);
    else this.reportFailure(await this.repository.rename(id, trimmed));
    await this.refresh();
  }

  async delete(id: DiagramId): Promise<void> {
    const isOpen = id === this.session.getSnapshot().id;
    // A save finishing after the delete would look like a conflict.
    if (isOpen) await this.session.flush();
    const result = await this.repository.delete(id);
    if (!result.ok) {
      this.reportFailure(result);
      return;
    }
    await this.refresh();
    if (!isOpen) return;
    const next = this.getSnapshot().diagrams[0];
    if (next) await this.showStored(next.id);
    else await this.showNew();
  }

  async leaveAnyway(): Promise<void> {
    const { confirmLeave } = this.getSnapshot();
    this.setState({ confirmLeave: null });
    await confirmLeave?.();
  }

  stay(): void {
    this.setState({ confirmLeave: null });
  }

  private async leave(next: Leave): Promise<void> {
    if (await this.session.flush()) await next();
    else this.setState({ confirmLeave: next });
  }

  private async showNew(name = UNTITLED, content: DiagramContent = EMPTY_CONTENT): Promise<void> {
    this.show(await this.repository.create(name, content));
    await this.refresh();
  }

  private async showStored(id: DiagramId): Promise<void> {
    this.show(await this.repository.load(id));
  }

  private show(result: Result<StoredDiagram, StorageError>): void {
    if (result.ok) this.session.show(result.value);
    else this.reportFailure(result);
  }

  private reportFailure(result: Result<unknown, StorageError>): void {
    if (!result.ok) this.setState({ error: result.error });
  }
}
