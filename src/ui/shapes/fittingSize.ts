import type { FittingSize } from '../../domain/edit/details';
import { fitJson } from './JsonShape';
import { fitTable } from './TableShape';
import type { MeasureText } from './text';

export const createFittingSize =
  (measure: MeasureText): FittingSize =>
  (node) => {
    switch (node.type) {
      case 'table':
        return fitTable(node, measure);
      case 'json':
        return fitJson(node, measure);
      default:
        return node;
    }
  };
