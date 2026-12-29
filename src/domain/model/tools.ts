import { NODE_TYPE_SPECS, NODE_TYPES, type NodeType } from './nodeTypes';

/** What the palette offers: every node type, and lines, which are not nodes. */
export const TOOLS = [...NODE_TYPES, 'line'] as const;
export type Tool = NodeType | 'line';

export const toolLabel = (tool: Tool): string =>
  tool === 'line' ? 'Line' : NODE_TYPE_SPECS[tool].label;
