import type { FittingSize } from '../../domain/edit/details';
import { fitTable } from './TableShape';
import type { MeasureText } from './text';

export const createFittingSize =
  (measure: MeasureText): FittingSize =>
  (node) =>
    node.type === 'table' ? fitTable(node, measure) : node;
