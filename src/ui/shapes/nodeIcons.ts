import {
  Archive,
  Database,
  Globe,
  type LucideIcon,
  Monitor,
  Network,
  Rows3,
  Server,
  SquareDashed,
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
  text: Type,
  boundary: SquareDashed,
};
