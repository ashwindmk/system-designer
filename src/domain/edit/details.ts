import {
  type CodeNode,
  type Column,
  type DiagramContent,
  type DiagramNode,
  type FormatNode,
  MAX_CODE_LENGTH,
  MAX_COLUMN_TEXT,
  MAX_COLUMNS,
  MAX_ITEMS,
  MAX_LABEL_LENGTH,
  type NodeId,
  type Outline,
  type RequirementsNode,
  type TableNode,
} from '../model/diagram';
import type { IconName } from '../model/iconNames';
import { CODE_LANGUAGES, FORMAT_LANGUAGES, type Language } from '../model/languages';
import type { Size } from '../model/nodeTypes';
import { assignBoundaries } from './boundaries';
import { formatJson } from './formatJson';

// Like every edit, these return the same object when they change nothing.

/** The size that shows all of a node's content; icons and images also keep the picture size of `before`. */
export type FittingSize = (node: DiagramNode, before: DiagramNode) => Size;

export function setIcon(content: DiagramContent, id: NodeId, icon: IconName): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'icon' || current.icon === icon) return content;
  const next = { ...current, icon };
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}

export function setOutline(content: DiagramContent, id: NodeId, outline: Outline): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'boundary' || current.outline === outline) return content;
  const next = { ...current, outline };
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}

/** Makes room for the text, or removes that room, around an icon or image that stays as it is. */
export function setPictureLabel(
  content: DiagramContent,
  id: NodeId,
  label: string,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'icon' && current?.type !== 'image') return content;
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

export type RequirementsContents = Pick<RequirementsNode, 'label' | 'items'>;

/** Items without text are dropped. */
export function setRequirements(
  content: DiagramContent,
  id: NodeId,
  { label, items }: RequirementsContents,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'requirements') return content;
  const next: RequirementsNode = {
    ...current,
    label: label.trim().slice(0, MAX_LABEL_LENGTH),
    items: items
      .map(({ text, done }) => ({ text: text.trim().slice(0, MAX_LABEL_LENGTH), done }))
      .filter(({ text }) => text !== '')
      .slice(0, MAX_ITEMS),
  };
  const isUnchanged =
    next.label === current.label &&
    next.items.length === current.items.length &&
    next.items.every(({ text, done }, index) => {
      const old = current.items[index];
      return text === old?.text && done === old.done;
    });
  return isUnchanged ? content : replaceAndGrow(content, current, next, fittingSize);
}

export function toggleRequirement(
  content: DiagramContent,
  id: NodeId,
  index: number,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'requirements' || !current.items[index]) return content;
  const items = current.items.map((item, position) =>
    position === index ? { ...item, done: !item.done } : item,
  );
  const next = { ...current, items };
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}

export interface CodeContents {
  readonly label: string;
  readonly language: Language;
  readonly text: string;
}

/** The node in the given language, or null when that belongs to the other type. */
function inLanguage(node: FormatNode | CodeNode, language: Language): FormatNode | CodeNode | null {
  if (node.type === 'format') {
    const match = FORMAT_LANGUAGES.find((option) => option === language);
    return match ? { ...node, language: match } : null;
  }
  const match = CODE_LANGUAGES.find((option) => option === language);
  return match ? { ...node, language: match } : null;
}

/** Changes a Format or Code block. Valid JSON is tidied; other text is kept as typed. */
export function setCode(
  content: DiagramContent,
  id: NodeId,
  { label, language, text }: CodeContents,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'format' && current?.type !== 'code') return content;
  const translated = inLanguage(current, language);
  if (!translated) return content;
  const cut = text.slice(0, MAX_CODE_LENGTH);
  const next = {
    ...translated,
    label: label.trim().slice(0, MAX_LABEL_LENGTH),
    text: language === 'json' ? formatJson(cut).text : cut,
  };
  const isUnchanged =
    next.label === current.label &&
    next.language === current.language &&
    next.text === current.text;
  return isUnchanged ? content : replaceAndGrow(content, current, next, fittingSize);
}
