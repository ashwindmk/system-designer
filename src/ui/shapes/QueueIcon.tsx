import { Icon, type IconNode, type LucideProps } from 'lucide-react';
import type { ReactElement } from 'react';

/** Reaches 6 units past both sides of the usual 24, since a square one looks like a table. */
const MESSAGES_IN_A_ROW: IconNode = [
  ['rect', { x: -5, y: 6, width: 34, height: 12, rx: 2, key: 'row' }],
  ['path', { d: 'M3.5 6v12M12 6v12M20.5 6v12', key: 'gaps' }],
];

export function QueueIcon(props: LucideProps): ReactElement {
  return <Icon iconNode={MESSAGES_IN_A_ROW} overflow="visible" {...props} />;
}
