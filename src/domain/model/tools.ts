import { NODE_TYPE_SPECS, type NodeType } from './nodeTypes';

/** Every node type, and lines, which are not nodes. */
export type Tool = NodeType | 'line';

/** What the palette offers, in its order. */
export const TOOLS = [
  'requirements',
  'box',
  'round',
  'cloud',
  'boundary',
  'line',
  'text',
  'icon',
  'client',
  'loadBalancer',
  'cache',
  'service',
  'database',
  'queue',
  'objectStorage',
  'externalSystem',
  'format',
  'code',
  'table',
  'image',
] as const satisfies readonly Tool[];

export const toolLabel = (tool: Tool): string =>
  tool === 'line' ? 'Line' : NODE_TYPE_SPECS[tool].label;
