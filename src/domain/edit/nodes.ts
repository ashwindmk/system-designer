import {
  type ArrowId,
  type DiagramContent,
  type DiagramNode,
  type Line,
  type LineId,
  MAX_LABEL_LENGTH,
  MAX_NODE_SIZE,
  type NodeId,
  type Picture,
  type Point,
  type Rect,
  snap,
} from '../model/diagram';
import { NODE_TYPE_SPECS, type NodeType, type Size } from '../model/nodeTypes';
import { assignBoundaries, assignLines, withContents } from './boundaries';
import type { Drawing } from './details';
import { loosen, rectsOf } from './lineEnds';
import { moveLine } from './lines';

// Every edit returns the same object when it changes nothing, so history can skip it.

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/** These need a picture, so they have their own functions. */
type PlainlyAdded = Exclude<NodeType, 'image' | 'mermaid'>;

function createNode(id: NodeId, type: PlainlyAdded, at: Point): DiagramNode {
  const { initialLabel, size } = NODE_TYPE_SPECS[type];
  const base = {
    id,
    label: initialLabel,
    x: snap(at.x - size.width / 2),
    y: snap(at.y - size.height / 2),
    ...size,
    attached: false,
    boundaryId: null,
  };
  switch (type) {
    case 'icon':
      return { ...base, type, icon: 'user' };
    case 'requirements':
      return { ...base, type, items: [{ text: 'First requirement', done: false }] };
    case 'table':
      return { ...base, type, columns: [{ name: 'id', dataType: 'uuid', key: 'primary' }] };
    case 'format':
      return { ...base, type, language: 'json', text: '{\n  "id": 1\n}' };
    case 'code':
      return { ...base, type, language: 'javascript', text: 'function getUser(id) {\n  // ...\n}' };
    case 'boundary':
      return { ...base, type, outline: 'box' };
    case 'text':
      return { ...base, type, style: 'regular', align: 'center' };
    default:
      return { ...base, type };
  }
}

/** Adds a node centred on `at`. */
export function addNode(
  content: DiagramContent,
  { id, type, at }: { readonly id: NodeId; readonly type: PlainlyAdded; readonly at: Point },
): DiagramContent {
  return insert(content, createNode(id, type, at));
}

const insert = (content: DiagramContent, node: DiagramNode): DiagramContent => ({
  ...content,
  nodes: assignBoundaries([...content.nodes, node], (added) => added === node),
});

/** The size of a new image or drawing: that of its picture, reduced to fit. */
export function sizeForPicture(type: 'image' | 'mermaid', { width, height }: Picture): Size {
  const { size, minSize } = NODE_TYPE_SPECS[type];
  const scale = Math.min(1, size.width / width, size.height / height);
  return {
    width: Math.max(minSize.width, Math.round(width * scale)),
    height: Math.max(minSize.height, Math.round(height * scale)),
  };
}

/** Adds an image centred on `at`. */
export function addImage(
  content: DiagramContent,
  { id, at, picture }: { readonly id: NodeId; readonly at: Point; readonly picture: Picture },
): DiagramContent {
  const { source } = picture;
  return insert(content, { ...pictureNode('image', id, at, picture), type: 'image', source });
}

/** Adds a drawing without a title, centred on `at`. */
export function addDrawing(
  content: DiagramContent,
  { id, at, drawing }: { readonly id: NodeId; readonly at: Point; readonly drawing: Drawing },
): DiagramContent {
  const { text, picture } = drawing;
  const { source } = picture;
  const base = pictureNode('mermaid', id, at, picture);
  return insert(content, { ...base, type: 'mermaid', text, source });
}

function pictureNode(type: 'image' | 'mermaid', id: NodeId, at: Point, picture: Picture) {
  const size = sizeForPicture(type, picture);
  return {
    id,
    label: '',
    x: snap(at.x - size.width / 2),
    y: snap(at.y - size.height / 2),
    ...size,
    attached: false,
    boundaryId: null,
  };
}

/** Moves nodes and lines, with everything that boundaries among them carry. */
export function moveNodes(
  content: DiagramContent,
  ids: ReadonlySet<NodeId | LineId>,
  delta: Point,
): DiagramContent {
  if (delta.x === 0 && delta.y === 0) return content;
  const moving = withContents(content.nodes, ids);
  if (moving.size === 0 && !content.lines.some(({ id }) => ids.has(id))) return content;

  const nodes = content.nodes.map((node) =>
    moving.has(node.id) ? { ...node, x: node.x + delta.x, y: node.y + delta.y } : node,
  );
  const carried = new Set(
    content.nodes
      .filter((node) => node.boundaryId !== null && moving.has(node.boundaryId))
      .map((node) => node.id),
  );
  const rects = rectsOf(content.nodes);
  const isCarried = (line: Line): boolean =>
    line.boundaryId !== null && moving.has(line.boundaryId);
  const lines = content.lines.map((line) => {
    const isSelected = ids.has(line.id);
    if (!isSelected && !isCarried(line)) return line;
    return moveLine(line, rects, delta, { isSelected, isMoving: (id) => moving.has(id) });
  });
  return {
    ...content,
    nodes: assignBoundaries(nodes, ({ id }) => moving.has(id) && !carried.has(id)),
    lines: assignLines(lines, nodes, (line) => ids.has(line.id) && !isCarried(line)),
  };
}

export function resizeNode(content: DiagramContent, id: NodeId, rect: Rect): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (!current) return content;

  const { minSize } = NODE_TYPE_SPECS[current.type];
  const width = clamp(rect.width, minSize.width, MAX_NODE_SIZE);
  const height = clamp(rect.height, minSize.height, MAX_NODE_SIZE);
  if (
    current.x === rect.x &&
    current.y === rect.y &&
    current.width === width &&
    current.height === height
  ) {
    return content;
  }
  const nodes = content.nodes.map((node) =>
    node.id === id ? { ...node, x: rect.x, y: rect.y, width, height } : node,
  );
  return {
    ...content,
    nodes: assignBoundaries(nodes, (node) => current.attached || node.id === id),
    lines: assignLines(content.lines, nodes, () => current.attached),
  };
}

export function setLabel(
  content: DiagramContent,
  id: NodeId | ArrowId | LineId,
  label: string,
): DiagramContent {
  const next = label.trim().slice(0, MAX_LABEL_LENGTH);
  const current = [...content.nodes, ...content.arrows, ...content.lines].find(
    (item) => item.id === id,
  );
  if (!current || current.label === next) return content;

  const relabel = <T extends { readonly id: string; readonly label: string }>(item: T): T =>
    item.id === id ? { ...item, label: next } : item;
  return {
    nodes: content.nodes.map(relabel),
    arrows: content.arrows.map(relabel),
    lines: content.lines.map(relabel),
  };
}

/**
 * Removes nodes, arrows and lines, plus every arrow attached to a removed node. Lines stuck to a
 * removed node stay where they are.
 */
export function remove(
  content: DiagramContent,
  ids: ReadonlySet<NodeId | ArrowId | LineId>,
): DiagramContent {
  const nodes = content.nodes.filter((node) => !ids.has(node.id));
  const arrows = content.arrows.filter(
    (arrow) => !ids.has(arrow.id) && !ids.has(arrow.source) && !ids.has(arrow.target),
  );
  const lines = content.lines.filter((line) => !ids.has(line.id));
  const changed =
    nodes.length !== content.nodes.length ||
    arrows.length !== content.arrows.length ||
    lines.length !== content.lines.length;
  if (!changed) return content;
  const rects = rectsOf(content.nodes);
  const loose = lines.map((line) => loosen(line, rects, (id) => ids.has(id)));
  const isReleased = ({ boundaryId }: DiagramNode | Line): boolean =>
    boundaryId !== null && ids.has(boundaryId);
  return {
    nodes: assignBoundaries(nodes, isReleased),
    arrows,
    lines: assignLines(loose, nodes, isReleased),
  };
}
