import { Icon, type IconNode, type LucideProps } from 'lucide-react';
import type { ReactElement } from 'react';

// Three small copies of the single symbol, linked. The outer two reach past the usual 24 units.

const BOLT =
  'M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z';
const BOLT_SCALE = 0.44;

const bolt = (x: number, y: number): IconNode[number] => [
  'path',
  {
    d: BOLT,
    transform: `translate(${x} ${y}) scale(${BOLT_SCALE}) translate(-12 -12)`,
    strokeWidth: 2 / BOLT_SCALE,
    key: `bolt ${x}`,
  },
];

const cylinder = (x: number, y: number): IconNode[number] => [
  'path',
  {
    d: `M${x - 4} ${y - 3}a4 1.5 0 0 1 8 0a4 1.5 0 0 1-8 0v6a4 1.5 0 0 0 8 0v-6`,
    key: `cylinder ${x}`,
  },
];

const LINKED_BOLTS: IconNode = [
  bolt(12, 5),
  bolt(1, 18),
  bolt(23, 18),
  ['path', { d: 'M7.5 9.5l-3 3M16.5 9.5l3 3M7 18.5h10', key: 'links' }],
];

const LINKED_CYLINDERS: IconNode = [
  cylinder(12, 5),
  cylinder(1, 18),
  cylinder(23, 18),
  ['path', { d: 'M7 9.5l-2.5 2.5M17 9.5l2.5 2.5M8 18.5h8', key: 'links' }],
];

export function DistributedCacheIcon(props: LucideProps): ReactElement {
  return <Icon iconNode={LINKED_BOLTS} overflow="visible" {...props} />;
}

export function DistributedDatabaseIcon(props: LucideProps): ReactElement {
  return <Icon iconNode={LINKED_CYLINDERS} overflow="visible" {...props} />;
}
