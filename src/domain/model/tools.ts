import { NODE_TYPE_SPECS, type NodeType } from './nodeTypes';

/** Every node type, and lines, which are not nodes. */
export type Tool = NodeType | 'line';

interface ToolSection {
  /** Not shown, but read out by screen readers. */
  readonly label: string;
  readonly tools: readonly Tool[];
}

/** What the palette offers, in its order. A box can be changed to a round or a cloud later. */
const TOOL_SECTIONS: readonly ToolSection[] = [
  { label: 'Notes', tools: ['requirements', 'text'] },
  { label: 'Shapes', tools: ['box', 'boundary', 'line', 'icon', 'image'] },
  {
    label: 'Components',
    tools: [
      'client',
      'cdn',
      'proxy',
      'reverseProxy',
      'loadBalancer',
      'apiGateway',
      'cache',
      'distributedCache',
      'service',
      'worker',
      'database',
      'distributedDatabase',
      'searchIndex',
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

/** Other words to find a tool by. */
const RELATED_WORDS: Readonly<Partial<Record<Tool, string>>> = {
  requirements: 'list checkbox functional',
  box: 'box rectangle round oval circle cloud',
  boundary: 'group region vpc subnet container',
  line: 'arrow connector',
  text: 'markdown heading title note',
  icon: 'logo aws symbol',
  image: 'picture photo png svg',
  client: 'browser user mobile web app',
  cdn: 'content delivery edge',
  proxy: 'forward',
  reverseProxy: 'nginx',
  loadBalancer: 'lb elb traffic',
  apiGateway: 'auth rate limit routing entry',
  cache: 'redis memcached memory',
  distributedCache: 'redis memcached memory',
  service: 'server api backend microservice',
  worker: 'job task consumer background async cron',
  database: 'db sql nosql',
  distributedDatabase: 'db sql nosql',
  searchIndex: 'elasticsearch full text autocomplete',
  queue: 'kafka message broker stream event',
  objectStorage: 's3 blob bucket file',
  externalSystem: 'third party internet',
  table: 'database schema column entity',
  format: 'json html protobuf graphql payload',
  code: 'snippet program',
  mermaid: 'diagram sequence flowchart',
};

/** The sections with the tools whose name or related words contain every word of the query. */
export function searchTools(query: string): readonly ToolSection[] {
  const wanted = query.toLowerCase().split(/\s+/).filter(Boolean);
  const isWanted = (tool: Tool): boolean => {
    const text = `${toolLabel(tool)} ${RELATED_WORDS[tool] ?? ''}`.toLowerCase();
    return wanted.every((word) => text.includes(word));
  };
  return TOOL_SECTIONS.map(({ label, tools }) => ({ label, tools: tools.filter(isWanted) })).filter(
    ({ tools }) => tools.length > 0,
  );
}
