export const NODE_TYPES = [
  'client',
  'service',
  'database',
  'cache',
  'queue',
  'loadBalancer',
  'objectStorage',
  'externalSystem',
  'text',
  'boundary',
] as const;

export type NodeType = (typeof NODE_TYPES)[number];

interface Size {
  readonly width: number;
  readonly height: number;
}

export interface NodeTypeSpec {
  readonly label: string;
  readonly size: Size;
  readonly minSize: Size;
}

const box = (label: string): NodeTypeSpec => ({
  label,
  size: { width: 160, height: 80 },
  minSize: { width: 80, height: 60 },
});

export const NODE_TYPE_SPECS: Readonly<Record<NodeType, NodeTypeSpec>> = {
  client: box('Client'),
  service: box('Service'),
  database: box('Database'),
  cache: box('Cache'),
  queue: box('Queue'),
  loadBalancer: box('Load Balancer'),
  objectStorage: box('Object Storage'),
  externalSystem: box('External System'),
  text: {
    label: 'Text',
    size: { width: 160, height: 40 },
    minSize: { width: 40, height: 30 },
  },
  boundary: {
    label: 'Boundary',
    size: { width: 400, height: 300 },
    minSize: { width: 120, height: 80 },
  },
};
