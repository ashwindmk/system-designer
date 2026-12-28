import { assignBoundaries } from '../domain/edit/boundaries';
import type { DiagramContent, DiagramNode } from '../domain/model/diagram';

/** Version of the stored diagram format, in the browser and in backup files. */
export const SCHEMA_VERSION = 3;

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

/** Before version 3, boundaries were not carried by the boundary around them. */
export function nestBoundaries(content: DiagramContent, version: number): DiagramContent {
  if (version >= 3) return content;
  return {
    ...content,
    nodes: assignBoundaries(content.nodes, (node) => node.type === 'boundary'),
  };
}
