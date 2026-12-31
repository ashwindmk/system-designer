export const NODE_TYPES = [
  'client',
  'service',
  'database',
  'distributedDatabase',
  'cache',
  'distributedCache',
  'queue',
  'loadBalancer',
  'cdn',
  'proxy',
  'reverseProxy',
  'apiGateway',
  'worker',
  'searchIndex',
  'objectStorage',
  'externalSystem',
  'table',
  'format',
  'code',
  'mermaid',
  'requirements',
  'box',
  'round',
  'cloud',
  'text',
  'boundary',
  'icon',
  'image',
] as const;

export type NodeType = (typeof NODE_TYPES)[number];

/** Whether a type holds more than a label, which is edited in a dialog. */
export const hasContents = (type: NodeType): boolean =>
  ['requirements', 'table', 'format', 'code', 'mermaid'].includes(type);

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface NodeTypeSpec {
  readonly label: string;
  /** Label of a new node. */
  readonly initialLabel: string;
  readonly size: Size;
  readonly minSize: Size;
}

const box = (label: string): NodeTypeSpec => ({
  label,
  initialLabel: label,
  size: { width: 160, height: 80 },
  minSize: { width: 80, height: 60 },
});

export const NODE_TYPE_SPECS: Readonly<Record<NodeType, NodeTypeSpec>> = {
  client: box('Client'),
  service: box('Service'),
  database: box('Database'),
  distributedDatabase: box('Distributed Database'),
  cache: box('Cache'),
  distributedCache: box('Distributed Cache'),
  queue: box('Queue'),
  loadBalancer: box('Load Balancer'),
  cdn: box('CDN'),
  proxy: box('Proxy'),
  reverseProxy: box('Reverse Proxy'),
  apiGateway: box('API Gateway'),
  worker: box('Worker'),
  searchIndex: box('Search Index'),
  objectStorage: box('Object Storage'),
  externalSystem: box('External System'),
  icon: {
    label: 'Icon',
    initialLabel: '',
    size: { width: 40, height: 40 },
    minSize: { width: 40, height: 40 },
  },
  image: {
    label: 'Image',
    initialLabel: '',
    // The largest size of a new image, which has the proportions of its picture.
    size: { width: 320, height: 320 },
    minSize: { width: 40, height: 40 },
  },
  table: {
    label: 'Table',
    initialLabel: 'table_name',
    size: { width: 240, height: 60 },
    minSize: { width: 120, height: 60 },
  },
  format: {
    label: 'Format',
    initialLabel: 'Payload',
    size: { width: 240, height: 100 },
    minSize: { width: 120, height: 60 },
  },
  code: {
    label: 'Code',
    initialLabel: 'Code',
    size: { width: 240, height: 100 },
    minSize: { width: 120, height: 60 },
  },
  mermaid: {
    label: 'Mermaid',
    initialLabel: '',
    // The largest size of a new drawing, which has the proportions of its picture.
    size: { width: 640, height: 640 },
    minSize: { width: 40, height: 40 },
  },
  requirements: {
    label: 'Requirements',
    initialLabel: 'Requirements',
    size: { width: 320, height: 80 },
    minSize: { width: 160, height: 60 },
  },
  box: {
    label: 'Box',
    initialLabel: 'Shape',
    size: { width: 160, height: 80 },
    minSize: { width: 40, height: 40 },
  },
  round: {
    label: 'Round',
    initialLabel: 'Shape',
    size: { width: 160, height: 80 },
    minSize: { width: 40, height: 40 },
  },
  cloud: {
    label: 'Cloud',
    initialLabel: 'Shape',
    size: { width: 180, height: 110 },
    minSize: { width: 80, height: 60 },
  },
  text: {
    label: 'Text',
    initialLabel: 'Text',
    size: { width: 160, height: 40 },
    minSize: { width: 40, height: 30 },
  },
  boundary: {
    label: 'Boundary',
    initialLabel: 'Boundary',
    size: { width: 400, height: 300 },
    minSize: { width: 120, height: 80 },
  },
};
