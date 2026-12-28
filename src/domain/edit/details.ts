import {
  type Column,
  type DiagramContent,
  type DiagramNode,
  MAX_COLUMN_TEXT,
  MAX_COLUMNS,
  MAX_LABEL_LENGTH,
  type NodeId,
  type TableNode,
} from '../model/diagram';
import type { IconName } from '../model/iconNames';
import type { Size } from '../model/nodeTypes';
import { assignBoundaries } from './boundaries';

// Like every edit, these return the same object when they change nothing.

/** The size that shows all of a node's content. */
export type FittingSize = (node: DiagramNode) => Size;

export function setIcon(content: DiagramContent, id: NodeId, icon: IconName): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'icon' || current.icon === icon) return content;
  const next = { ...current, icon };
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}

/** Replaces a node, growing it when its new content needs more room. */
function replaceAndGrow(
  content: DiagramContent,
  next: DiagramNode,
  fittingSize: FittingSize,
): DiagramContent {
  const fit = fittingSize(next);
  const grown = {
    ...next,
    width: Math.max(next.width, fit.width),
    height: Math.max(next.height, fit.height),
  };
  const nodes = content.nodes.map((node) => (node.id === next.id ? grown : node));
  return { ...content, nodes: assignBoundaries(nodes, ({ id }) => id === next.id) };
}

const isSameColumn = (a: Column, b: Column | undefined): boolean =>
  a.name === b?.name && a.dataType === b.dataType && a.key === b.key;

export type TableContents = Pick<TableNode, 'label' | 'columns'>;

/** Columns without a name are dropped. */
export function setTable(
  content: DiagramContent,
  id: NodeId,
  { label, columns }: TableContents,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'table') return content;
  const next: TableNode = {
    ...current,
    label: label.trim().slice(0, MAX_LABEL_LENGTH),
    columns: columns
      .map(({ name, dataType, key }) => ({
        name: name.trim().slice(0, MAX_COLUMN_TEXT),
        dataType: dataType.trim().slice(0, MAX_COLUMN_TEXT),
        key,
      }))
      .filter(({ name }) => name !== '')
      .slice(0, MAX_COLUMNS),
  };
  const isUnchanged =
    next.label === current.label &&
    next.columns.length === current.columns.length &&
    next.columns.every((column, index) => isSameColumn(column, current.columns[index]));
  return isUnchanged ? content : replaceAndGrow(content, next, fittingSize);
}
