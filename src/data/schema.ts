import { assignBoundaries } from '../domain/edit/boundaries';
import type { DiagramContent, DiagramNode } from '../domain/model/diagram';
import { textAsMarkdown } from './textAsMarkdown';

/** Version of the stored diagram format, in the browser and in backup files. */
export const SCHEMA_VERSION = 10;

/** The styles a text had in version 7, besides regular. */
const HEADING_STYLES: readonly unknown[] = ['h1', 'h2', 'h3', 'h4', 'h5'];

export type Fields = Readonly<Record<string, unknown>>;

/** Brings one node of any older version up to the current one. Its values are not checked. */
export function upgradeNode(node: Fields, version: number): Fields {
  let result = node;
  // Version 1 had no `attached`: every boundary carried the nodes placed inside it.
  // Boundaries are now detached unless the user attaches them, so older ones start detached too.
  if (version < 2) result = { ...result, attached: false, boundaryId: null };
  if (version < 4) {
    if (result.type === 'json') result = { ...result, type: 'format', language: 'json' };
    if (result.type === 'boundary') result = { ...result, outline: 'box' };
  }
  if (version < 7 && result.type === 'text') {
    result = { ...result, align: 'center' };
  }
  if (version < 8 && result.type === 'text' && typeof result.label === 'string') {
    const { style, ...text } = result;
    result = { ...text, label: textAsMarkdown(result.label, HEADING_STYLES.indexOf(style) + 1) };
  }
  return result;
}

/** Before version 3, boundaries were not carried by the boundary around them. */
export function nestBoundaries(content: DiagramContent, version: number): DiagramContent {
  if (version >= 3) return content;
  return {
    ...content,
    nodes: assignBoundaries(content.nodes, (node) => node.type === 'boundary'),
  };
}

/** Content as this app stored it. Unlike a backup file it is trusted, so it is not checked. */
export interface StoredContent {
  readonly nodes: readonly object[];
  readonly arrows: DiagramContent['arrows'];
  /** Missing before version 4. */
  readonly lines?: DiagramContent['lines'];
}

export function upgradeContent(content: StoredContent, version: number): DiagramContent {
  const nodes = content.nodes.map((node) => upgradeNode({ ...node }, version));
  return nestBoundaries(
    { lines: [], ...content, nodes: nodes as readonly object[] as readonly DiagramNode[] },
    version,
  );
}
