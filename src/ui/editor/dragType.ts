import { TOOLS, type Tool } from '../../domain/model/tools';

const MIME_TYPE = 'application/x-system-designer-tool';

export function writeDraggedTool(transfer: DataTransfer, tool: Tool): void {
  transfer.setData(MIME_TYPE, tool);
  transfer.effectAllowed = 'copy';
}

export function readDraggedTool(transfer: DataTransfer): Tool | null {
  const value = transfer.getData(MIME_TYPE);
  return TOOLS.find((tool) => tool === value) ?? null;
}
