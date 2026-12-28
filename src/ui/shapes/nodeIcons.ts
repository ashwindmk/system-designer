import {
  Archive,
  Braces,
  Database,
  Globe,
  type LucideIcon,
  Monitor,
  Network,
  Rows3,
  Server,
  Shapes,
  SquareDashed,
  Table2,
  Type,
  Zap,
} from 'lucide-react';
import type { NodeType } from '../../domain/model/nodeTypes';

export const NODE_ICONS: Readonly<Record<NodeType, LucideIcon>> = {
  client: Monitor,
  service: Server,
  database: Database,
  cache: Zap,
  queue: Rows3,
  loadBalancer: Network,
  objectStorage: Archive,
  externalSystem: Globe,
  icon: Shapes,
  table: Table2,
  json: Braces,
  text: Type,
  boundary: SquareDashed,
};
