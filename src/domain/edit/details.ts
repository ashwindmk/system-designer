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
  MAX_NODE_SIZE,
  type MermaidNode,
  type NodeId,
  type Outline,
  outlineChoice,
  type Picture,
  type RequirementsNode,
  type TableNode,
  type TextNode,
} from '../model/diagram';
import type { IconName } from '../model/iconNames';
import { CODE_LANGUAGES, FORMAT_LANGUAGES, type Language } from '../model/languages';
import { NODE_TYPE_SPECS, type Size } from '../model/nodeTypes';
import { assignBoundaries } from './boundaries';
import { formatJson } from './formatJson';

// Like every edit, these return the same object when they change nothing.

/** The size that shows all of a node's content; those with a picture keep its size from `before`. */
export type FittingSize = (node: DiagramNode, before: DiagramNode) => Size;

export function setIcon(content: DiagramContent, id: NodeId, icon: IconName): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'icon' || current.icon === icon) return content;
  const next = { ...current, icon };
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}

/** Changes the outline of a boundary, or turns a box, round or cloud into another of these. */
export function setOutline(content: DiagramContent, id: NodeId, outline: Outline): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (!current || [null, outline].includes(outlineChoice(current))) return content;
  if (current.type === 'boundary') {
    const next = { ...current, outline };
    return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
  }
  const { minSize } = NODE_TYPE_SPECS[outline];
  const width = Math.max(current.width, minSize.width);
  const height = Math.max(current.height, minSize.height);
  const next: DiagramNode = { ...current, type: outline, width, height };
  const nodes = content.nodes.map((node) => (node === current ? next : node));
  const hasGrown = width > current.width || height > current.height;
  return {
    ...content,
    nodes: hasGrown ? assignBoundaries(nodes, (node) => node === next) : nodes,
  };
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

/** A text, and the picture drawn from it. */
export interface Drawing {
  readonly text: string;
  readonly picture: Picture;
}

export type DrawingContents = Drawing & Pick<MermaidNode, 'label'>;

/** Keeps the width; the height follows the proportions of the picture and the title. */
export function setDrawing(
  content: DiagramContent,
  id: NodeId,
  { label, text, picture }: DrawingContents,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'mermaid') return content;
  const { width } = current;
  const next: MermaidNode = {
    ...current,
    label: label.trim().slice(0, MAX_LABEL_LENGTH),
    text,
    source: picture.source,
  };
  if (next.label === current.label && text === current.text && next.source === current.source) {
    return content;
  }
  const { minSize } = NODE_TYPE_SPECS.mermaid;
  const pictureHeight = Math.round((width * picture.height) / picture.width);
  const untitled = { ...next, label: '', height: Math.max(minSize.height, pictureHeight) };
  const height = Math.min(MAX_NODE_SIZE, fittingSize(next, untitled).height);
  const resized = { ...next, height };
  const nodes = content.nodes.map((node) => (node === current ? resized : node));
  return { ...content, nodes: assignBoundaries(nodes, (node) => node === resized) };
}

/** The share of extra width that goes to the left, so that the aligned side stays in place. */
const LEFT_SHARE = { left: 0, center: 0.5, right: 1 } as const;

function replaceText(
  content: DiagramContent,
  current: TextNode,
  next: TextNode,
  fittingSize: FittingSize,
): DiagramContent {
  const extra = Math.max(0, fittingSize(next, current).width - current.width);
  const x = current.x - Math.round(extra * LEFT_SHARE[next.align]);
  return replaceAndGrow(content, current, { ...next, x }, fittingSize);
}

export type TextFormat = Partial<Pick<TextNode, 'style' | 'align'>>;

/** Changes how a text looks. Its box grows when a new style needs more room. */
export function setTextFormat(
  content: DiagramContent,
  id: NodeId,
  format: TextFormat,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'text') return content;
  const next = { ...current, ...format };
  if (next.style !== current.style) return replaceText(content, current, next, fittingSize);
  if (next.align === current.align) return content;
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}

/** Changes the words of a text. Its box grows when they need more room. */
export function setText(
  content: DiagramContent,
  id: NodeId,
  label: string,
  fittingSize: FittingSize,
): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'text') return content;
  const next = { ...current, label: label.trim().slice(0, MAX_LABEL_LENGTH) };
  return next.label === current.label ? content : replaceText(content, current, next, fittingSize);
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
