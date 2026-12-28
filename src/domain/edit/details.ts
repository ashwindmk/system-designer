import {
  type Column,
  type DiagramContent,
  type DiagramNode,
  type JsonNode,
  MAX_COLUMN_TEXT,
  MAX_COLUMNS,
  MAX_JSON_LENGTH,
  MAX_LABEL_LENGTH,
  type NodeId,
  type TableNode,
} from '../model/diagram';
import type { IconName } from '../model/iconNames';
import type { Size } from '../model/nodeTypes';
import { assignBoundaries } from './boundaries';
import { formatJson } from './formatJson';

// Like every edit, these return the same object when they change nothing.

/** The size that shows all of a node's content; an icon also keeps the picture size of `before`. */
export type FittingSize = (node: DiagramNode, before: DiagramNode) => Size;

export function setIcon(content: DiagramContent, id: NodeId, icon: IconName): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'icon' || current.icon === icon) return content;
  const next = { ...current, icon };
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}

/** Makes room for the text, or removes that room, around a picture that stays as it is. */
export function setIconLabel(
  content: DiagramContent,
  id: NodeId,
  label: string,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'icon') return content;
  const labelled = { ...current, label: label.trim().slice(0, MAX_LABEL_LENGTH) };
  if (labelled.label === current.label) return content;
  const { width, height } = fittingSize(labelled, current);
  const next = { ...labelled, x: current.x + (current.width - width) / 2, width, height };
  const nodes = content.nodes.map((node) => (node === current ? next : node));
  return { ...content, nodes: assignBoundaries(nodes, (node) => node.id === id) };
}

/** Replaces a node, growing it when its new content needs more room. */
function replaceAndGrow(
  content: DiagramContent,
  current: DiagramNode,
  next: DiagramNode,
  fittingSize: FittingSize,
): DiagramContent {
  const fit = fittingSize(next, current);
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
  return isUnchanged ? content : replaceAndGrow(content, current, next, fittingSize);
}

export type JsonContents = Pick<JsonNode, 'label' | 'text'>;

/** Valid JSON is tidied; other text is kept as typed. */
export function setJson(
  content: DiagramContent,
  id: NodeId,
  { label, text }: JsonContents,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'json') return content;
  const next: JsonNode = {
    ...current,
    label: label.trim().slice(0, MAX_LABEL_LENGTH),
    text: formatJson(text.slice(0, MAX_JSON_LENGTH)).text,
  };
  const isUnchanged = next.label === current.label && next.text === current.text;
  return isUnchanged ? content : replaceAndGrow(content, current, next, fittingSize);
}
