import type { DiagramContent, DiagramId } from '../model/diagram';
import type { Result } from '../model/result';

export interface DiagramSummary {
  readonly id: DiagramId;
  readonly name: string;
  /** Milliseconds since the Unix epoch. */
  readonly updatedAt: number;
  /** Rises with every content save; renaming leaves it unchanged. */
  readonly revision: number;
}

export interface StoredDiagram extends DiagramSummary {
  readonly content: DiagramContent;
}

export type StorageError =
  | { readonly kind: 'quotaExceeded' }
  /** Blocked by the browser, or an unexpected failure. */
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'notFound' }
  /** Saved by a newer version of the app than the one running in this tab. */
  | { readonly kind: 'newerVersion' };

/** `conflict`: the stored revision is not the expected one, so another tab saved first. */
export type SaveError = StorageError | { readonly kind: 'conflict' };

export interface DiagramRepository {
  /** Most recently updated first. */
  list(): Promise<Result<readonly DiagramSummary[], StorageError>>;
  load(id: DiagramId): Promise<Result<StoredDiagram, StorageError>>;
  create(name: string, content: DiagramContent): Promise<Result<StoredDiagram, StorageError>>;
  save(
    id: DiagramId,
    content: DiagramContent,
    expectedRevision: number,
  ): Promise<Result<DiagramSummary, SaveError>>;
  rename(id: DiagramId, name: string): Promise<Result<DiagramSummary, StorageError>>;
  delete(id: DiagramId): Promise<Result<void, StorageError>>;
  /** Reports diagrams created, saved, renamed or deleted by other tabs. */
  onExternalChange(listener: (id: DiagramId) => void): () => void;
}
