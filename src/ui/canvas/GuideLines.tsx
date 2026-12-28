import { ViewportPortal } from '@xyflow/react';
import type { ReactElement } from 'react';
import type { Guide } from './alignDrag';

/** Lines shown while a dragged node is aligned with others. */
export function GuideLines({ guides }: { readonly guides: readonly Guide[] }): ReactElement {
  return (
    <ViewportPortal>
      <svg className="guides" aria-hidden="true">
        {guides.map(({ axis, at, from, to }) => (
          <line
            key={axis}
            {...(axis === 'x'
              ? { x1: at, x2: at, y1: from, y2: to }
              : { x1: from, x2: to, y1: at, y2: at })}
          />
        ))}
      </svg>
    </ViewportPortal>
  );
}
