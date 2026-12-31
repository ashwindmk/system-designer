import { NODE_TYPE_SPECS, type NodeType } from './nodeTypes';

/** Every node type, and lines, which are not nodes. */
export type Tool = NodeType | 'line';

interface ToolSection {
  readonly label: string;
  readonly tools: readonly Tool[];
}

/** What the palette offers, in its order. A box can be changed to a round or a cloud later. */
export const TOOL_SECTIONS: readonly ToolSection[] = [
  {
    label: 'Shapes',
    tools: ['requirements', 'box', 'boundary', 'line', 'text', 'icon', 'image'],
  },
  {
    label: 'Components',
    tools: [
      'client',
      'cdn',
      'proxy',
      'reverseProxy',
      'loadBalancer',
      'cache',
      'distributedCache',
      'service',
      'database',
      'distributedDatabase',
      'queue',
      'objectStorage',
      'externalSystem',
    ],
  },
  { label: 'Code and data', tools: ['table', 'format', 'code', 'mermaid'] },
];

export const TOOLS: readonly Tool[] = TOOL_SECTIONS.flatMap(({ tools }) => tools);

export function toolLabel(tool: Tool): string {
  if (tool === 'line') return 'Line';
  return tool === 'box' ? 'Shape' : NODE_TYPE_SPECS[tool].label;
}
