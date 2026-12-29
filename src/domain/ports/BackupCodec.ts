import type { DiagramContent } from '../model/diagram';
import type { Result } from '../model/result';

/** Larger files are refused before they are read. */
export const MAX_BACKUP_BYTES = 100 * 1024 * 1024;

export type BackupError =
  | { readonly kind: 'notJson' }
  | { readonly kind: 'newerVersion'; readonly version: number }
  /** `path` names the first wrong value, for example "nodes[3].width". */
  | { readonly kind: 'invalid'; readonly path: string };

export interface Backup {
  readonly name: string;
  readonly content: DiagramContent;
}

export interface BackupCodec {
  encode(backup: Backup): string;
  decode(text: string): Result<Backup, BackupError>;
}
