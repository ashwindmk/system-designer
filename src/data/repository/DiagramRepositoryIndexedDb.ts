import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { DiagramContent, DiagramId } from '../../domain/model/diagram';
import { err, ok, type Result } from '../../domain/model/result';
import type {
  DiagramRepository,
  DiagramSummary,
  SaveError,
  StorageError,
  StoredDiagram,
} from '../../domain/ports/DiagramRepository';
import { nestBoundaries, SCHEMA_VERSION, upgradeNodeFromV1 } from '../schema';

const DATABASE = 'system-designer';
const DATABASE_VERSION = 1;
const STORES = ['summaries', 'contents'] as const;

interface Schema extends DBSchema {
  summaries: { key: DiagramId; value: DiagramSummary };
  contents: {
    key: DiagramId;
    value: {
      readonly id: DiagramId;
      readonly schemaVersion: number;
      readonly content: DiagramContent;
    };
  };
}

const toStorageError = (error: unknown): StorageError =>
  error instanceof DOMException && error.name === 'QuotaExceededError'
    ? { kind: 'quotaExceeded' }
    : { kind: 'unavailable' };

export class DiagramRepositoryIndexedDb implements DiagramRepository {
  private database: Promise<IDBPDatabase<Schema>> | null = null;

  constructor(
    private readonly channel: BroadcastChannel,
    private readonly newId: () => string,
    private readonly now: () => number,
  ) {}

  list(): Promise<Result<readonly DiagramSummary[], StorageError>> {
    return this.attempt(async (database) => {
      const summaries = await database.getAll('summaries');
      return ok(summaries.sort((a, b) => b.updatedAt - a.updatedAt));
    });
  }

  load(id: DiagramId): Promise<Result<StoredDiagram, StorageError>> {
    return this.attempt(async (database): Promise<Result<StoredDiagram, StorageError>> => {
      const transaction = database.transaction(STORES);
      const [summary, stored] = await Promise.all([
        transaction.objectStore('summaries').get(id),
        transaction.objectStore('contents').get(id),
        transaction.done,
      ]);
      if (!summary || !stored) return err({ kind: 'notFound' });
      const { schemaVersion, content } = stored;
      if (schemaVersion > SCHEMA_VERSION) return err({ kind: 'newerVersion' });
      const nodes = schemaVersion === 1 ? content.nodes.map(upgradeNodeFromV1) : content.nodes;
      return ok({ ...summary, content: nestBoundaries({ ...content, nodes }, schemaVersion) });
    });
  }

  create(name: string, content: DiagramContent): Promise<Result<StoredDiagram, StorageError>> {
    return this.attempt(async (database) => {
      const summary = { id: this.newId(), name, updatedAt: this.now(), revision: 1 };
      const transaction = database.transaction(STORES, 'readwrite');
      await Promise.all([
        transaction.objectStore('summaries').put(summary),
        transaction
          .objectStore('contents')
          .put({ id: summary.id, schemaVersion: SCHEMA_VERSION, content }),
        transaction.done,
      ]);
      this.channel.postMessage(summary.id);
      return ok({ ...summary, content });
    });
  }

  save(
    id: DiagramId,
    content: DiagramContent,
    expectedRevision: number,
  ): Promise<Result<DiagramSummary, SaveError>> {
    return this.attempt<DiagramSummary, SaveError>(async (database) => {
      // One transaction, so no other tab can save between the check and the write.
      const transaction = database.transaction(STORES, 'readwrite');
      const summaries = transaction.objectStore('summaries');
      const current = await summaries.get(id);
      if (!current) return err({ kind: 'notFound' });
      if (current.revision !== expectedRevision) return err({ kind: 'conflict' });

      const next = { ...current, updatedAt: this.now(), revision: current.revision + 1 };
      await Promise.all([
        summaries.put(next),
        transaction.objectStore('contents').put({ id, schemaVersion: SCHEMA_VERSION, content }),
        transaction.done,
      ]);
      this.channel.postMessage(id);
      return ok(next);
    });
  }

  rename(id: DiagramId, name: string): Promise<Result<DiagramSummary, StorageError>> {
    return this.attempt(async (database) => {
      const transaction = database.transaction('summaries', 'readwrite');
      const current = await transaction.store.get(id);
      if (!current) return err({ kind: 'notFound' });
      const next = { ...current, name };
      await Promise.all([transaction.store.put(next), transaction.done]);
      this.channel.postMessage(id);
      return ok(next);
    });
  }

  delete(id: DiagramId): Promise<Result<void, StorageError>> {
    return this.attempt(async (database) => {
      const transaction = database.transaction(STORES, 'readwrite');
      await Promise.all([
        transaction.objectStore('summaries').delete(id),
        transaction.objectStore('contents').delete(id),
        transaction.done,
      ]);
      this.channel.postMessage(id);
      return ok(undefined);
    });
  }

  onExternalChange(listener: (id: DiagramId) => void): () => void {
    const handleMessage = (event: MessageEvent<DiagramId>): void => listener(event.data);
    this.channel.addEventListener('message', handleMessage);
    return () => this.channel.removeEventListener('message', handleMessage);
  }

  private async attempt<T, E>(
    operation: (database: IDBPDatabase<Schema>) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | StorageError>> {
    try {
      return await operation(await this.open());
    } catch (error) {
      return err(toStorageError(error));
    }
  }

  private open(): Promise<IDBPDatabase<Schema>> {
    const forget = (): void => {
      this.database = null;
    };
    this.database ??= openDB<Schema>(DATABASE, DATABASE_VERSION, {
      upgrade: (database) => {
        for (const store of STORES) database.createObjectStore(store, { keyPath: 'id' });
      },
      // A newer version of the app in another tab needs this connection closed to upgrade.
      blocking: (_current, _blocked, event) => {
        (event.target as IDBDatabase).close();
        forget();
      },
      terminated: forget,
    }).catch((error: unknown) => {
      // Lets the next call try again, for example after the user frees some space.
      forget();
      throw error;
    });
    return this.database;
  }
}
