import type { FittingSize } from '../../domain/edit/details';
import { fitCode } from './CodeShape';
import { fitIcon } from './IconShape';
import { fitPicture } from './PictureShape';
import { fitRequirements } from './RequirementsShape';
import { fitTable } from './TableShape';
import { fitText } from './TextShape';
import type { MeasureText } from './text';

export const createFittingSize =
  (measure: MeasureText): FittingSize =>
  (node, before) => {
    switch (node.type) {
      case 'icon':
        return before.type === 'icon' ? fitIcon(node, before, measure) : node;
      case 'image':
      case 'mermaid':
        return before.type === node.type ? fitPicture(node, before, measure) : node;
      case 'requirements':
        return fitRequirements(node, measure);
      case 'text':
        return fitText(node, measure);
      case 'table':
        return fitTable(node, measure);
      case 'format':
      case 'code':
        return fitCode(node, measure);
      default:
        return node;
    }
  };
