import type { DiagramNode } from '../domain/model/diagram';

/** Version of the stored diagram format, in the browser and in backup files. */
export const SCHEMA_VERSION = 2;

/**
 * Version 1 had no `attached`: every boundary carried the nodes placed inside it.
 * Boundaries are now detached unless the user attaches them, so older ones start detached too.
 */
export const upgradeNodeFromV1 = <T extends object>(
  node: T,
): T & Pick<DiagramNode, 'attached' | 'boundaryId'> => ({
  ...node,
  attached: false,
  boundaryId: null,
});
