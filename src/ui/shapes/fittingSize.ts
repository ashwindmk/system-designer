import type { FittingSize } from '../../domain/edit/details';
import { fitCode } from './CodeShape';
import { fitIcon } from './IconShape';
import { fitTable } from './TableShape';
import type { MeasureText } from './text';

export const createFittingSize =
  (measure: MeasureText): FittingSize =>
  (node, before) => {
    switch (node.type) {
      case 'icon':
        return before.type === 'icon' ? fitIcon(node, before, measure) : node;
      case 'table':
        return fitTable(node, measure);
      case 'format':
      case 'code':
        return fitCode(node, measure);
      default:
        return node;
    }
  };
