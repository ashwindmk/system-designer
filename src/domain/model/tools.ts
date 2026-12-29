import { NODE_TYPE_SPECS, type NodeType } from './nodeTypes';

/** Every node type, and lines, which are not nodes. */
export type Tool = NodeType | 'line';

/** What the palette offers, in its order. A box can be changed to a round or a cloud later. */
export const TOOLS = [
  'requirements',
  'box',
  'boundary',
  'line',
  'text',
  'icon',
  'client',
  'loadBalancer',
  'cache',
  'distributedCache',
  'service',
  'database',
  'distributedDatabase',
  'queue',
  'objectStorage',
  'externalSystem',
  'format',
  'code',
  'mermaid',
  'table',
  'image',
] as const satisfies readonly Tool[];

export function toolLabel(tool: Tool): string {
  if (tool === 'line') return 'Line';
  return tool === 'box' ? 'Shape' : NODE_TYPE_SPECS[tool].label;
}
