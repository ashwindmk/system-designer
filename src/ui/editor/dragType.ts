import { NODE_TYPES, type NodeType } from '../../domain/model/nodeTypes';

const MIME_TYPE = 'application/x-system-designer-node';

export function writeDraggedType(transfer: DataTransfer, type: NodeType): void {
  transfer.setData(MIME_TYPE, type);
  transfer.effectAllowed = 'copy';
}

export function readDraggedType(transfer: DataTransfer): NodeType | null {
  const value = transfer.getData(MIME_TYPE);
  return NODE_TYPES.find((type) => type === value) ?? null;
}
