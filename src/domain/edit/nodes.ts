import {
  type ArrowId,
  type DiagramContent,
  type DiagramNode,
  MAX_LABEL_LENGTH,
  MAX_NODE_SIZE,
  type NodeId,
  type Point,
  type Rect,
  snap,
} from '../model/diagram';
import { NODE_TYPE_SPECS, type NodeType } from '../model/nodeTypes';
import { assignBoundaries, withContents } from './boundaries';

// Every edit returns the same object when it changes nothing, so history can skip it.

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/** Adds a node centred on `at`. */
export function addNode(
  content: DiagramContent,
  { id, type, at }: { readonly id: NodeId; readonly type: NodeType; readonly at: Point },
): DiagramContent {
  const { label, size } = NODE_TYPE_SPECS[type];
  const node: DiagramNode = {
    id,
    type,
    label,
    x: snap(at.x - size.width / 2),
    y: snap(at.y - size.height / 2),
    ...size,
    boundaryId: null,
  };
  const affected = (nodeId: NodeId): boolean => type === 'boundary' || nodeId === id;
  return { ...content, nodes: assignBoundaries([...content.nodes, node], affected) };
}

export function moveNodes(
  content: DiagramContent,
  ids: ReadonlySet<NodeId>,
  delta: Point,
): DiagramContent {
  if (delta.x === 0 && delta.y === 0) return content;
  const moving = withContents(content.nodes, ids);
  if (moving.size === 0) return content;

  const nodes = content.nodes.map((node) =>
    moving.has(node.id) ? { ...node, x: node.x + delta.x, y: node.y + delta.y } : node,
  );
  const carried = new Set(
    content.nodes
      .filter((node) => node.boundaryId !== null && moving.has(node.boundaryId))
      .map((node) => node.id),
  );
  return { ...content, nodes: assignBoundaries(nodes, (id) => moving.has(id) && !carried.has(id)) };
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
  const isBoundary = current.type === 'boundary';
  return { ...content, nodes: assignBoundaries(nodes, (nodeId) => isBoundary || nodeId === id) };
}

export function setLabel(
  content: DiagramContent,
  id: NodeId | ArrowId,
  label: string,
): DiagramContent {
  const next = label.trim().slice(0, MAX_LABEL_LENGTH);
  const current = [...content.nodes, ...content.arrows].find((item) => item.id === id);
  if (!current || current.label === next) return content;

  const relabel = <T extends { readonly id: string; readonly label: string }>(item: T): T =>
    item.id === id ? { ...item, label: next } : item;
  return { nodes: content.nodes.map(relabel), arrows: content.arrows.map(relabel) };
}

/** Removes nodes and arrows, plus every arrow attached to a removed node. */
export function remove(
  content: DiagramContent,
  ids: ReadonlySet<NodeId | ArrowId>,
): DiagramContent {
  const nodes = content.nodes
    .filter((node) => !ids.has(node.id))
    .map((node) =>
      node.boundaryId !== null && ids.has(node.boundaryId) ? { ...node, boundaryId: null } : node,
    );
  const arrows = content.arrows.filter(
    (arrow) => !ids.has(arrow.id) && !ids.has(arrow.source) && !ids.has(arrow.target),
  );
  const changed = nodes.length !== content.nodes.length || arrows.length !== content.arrows.length;
  return changed ? { nodes, arrows } : content;
}
