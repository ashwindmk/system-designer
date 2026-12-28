import type { FittingSize } from '../../domain/edit/details';
import { fitIcon } from './IconShape';
import { fitJson } from './JsonShape';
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
      case 'json':
        return fitJson(node, measure);
      default:
        return node;
    }
  };
