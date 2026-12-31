import { Icon, type IconNode, type LucideProps } from 'lucide-react';
import type { ReactElement } from 'react';

// Lines reach up to 3 units past the usual 24.

const GLOBE_WITH_EDGES: IconNode = [
  ['circle', { cx: 12, cy: 12, r: 5.5, key: 'globe' }],
  ['path', { d: 'M6.5 12h11M12 6.5c-2.6 3.2-2.6 7.8 0 11c2.6-3.2 2.6-7.8 0-11', key: 'grid' }],
  ['circle', { cx: 3, cy: 3, r: 1.5, key: 'top left' }],
  ['circle', { cx: 21, cy: 3, r: 1.5, key: 'top right' }],
  ['circle', { cx: 3, cy: 21, r: 1.5, key: 'bottom left' }],
  ['circle', { cx: 21, cy: 21, r: 1.5, key: 'bottom right' }],
  [
    'path',
    {
      d: 'M4.2 4.2l3.6 3.6M19.8 4.2l-3.6 3.6M4.2 19.8l3.6-3.6M19.8 19.8l-3.6-3.6',
      key: 'links',
    },
  ],
];

const MANY_TO_ONE: IconNode = [
  ['rect', { x: 9, y: 6, width: 6, height: 12, rx: 1.5, key: 'proxy' }],
  ['circle', { cx: 2, cy: 6, r: 1.5, key: 'upper client' }],
  ['circle', { cx: 2, cy: 18, r: 1.5, key: 'lower client' }],
  ['path', { d: 'M3.3 6.8L9 10M3.3 17.2L9 14M15 12h8M20 9l3 3l-3 3', key: 'requests' }],
];

const ONE_TO_MANY: IconNode = [
  ['rect', { x: 9, y: 6, width: 6, height: 12, rx: 1.5, key: 'proxy' }],
  ['circle', { cx: 22, cy: 6, r: 1.5, key: 'upper server' }],
  ['circle', { cx: 22, cy: 18, r: 1.5, key: 'lower server' }],
  ['path', { d: 'M20.7 6.8L15 10M20.7 17.2L15 14M-2 12h7M2.5 9l3 3l-3 3', key: 'requests' }],
];

export function CdnIcon(props: LucideProps): ReactElement {
  return <Icon iconNode={GLOBE_WITH_EDGES} overflow="visible" {...props} />;
}

export function ProxyIcon(props: LucideProps): ReactElement {
  return <Icon iconNode={MANY_TO_ONE} overflow="visible" {...props} />;
}

export function ReverseProxyIcon(props: LucideProps): ReactElement {
  return <Icon iconNode={ONE_TO_MANY} overflow="visible" {...props} />;
}
