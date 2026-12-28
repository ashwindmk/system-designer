import type { Arrow, ArrowId, DiagramContent, DiagramNode, NodeId } from '../model/diagram';
import { contains } from './boundaries';

const surrounds = (outer: DiagramNode, inner: DiagramNode): boolean =>
  outer.type === 'boundary' && inner.type !== 'boundary' && contains(outer, inner);

export function canConnect(content: DiagramContent, source: NodeId, target: NodeId): boolean {
  if (source === target) return false;
  const from = content.nodes.find((node) => node.id === source);
  const to = content.nodes.find((node) => node.id === target);
  if (!from || !to || from.type === 'text' || to.type === 'text') return false;
  if (surrounds(from, to) || surrounds(to, from)) return false;
  return !content.arrows.some((arrow) => arrow.source === source && arrow.target === target);
}

export function connect(
  content: DiagramContent,
  { id, source, target }: Pick<Arrow, 'id' | 'source' | 'target'>,
): DiagramContent {
  if (!canConnect(content, source, target)) return content;
  const arrow: Arrow = { id, source, target, label: '', line: 'solid', direction: 'oneWay' };
  return { ...content, arrows: [...content.arrows, arrow] };
}

export function styleArrow(
  content: DiagramContent,
  id: ArrowId,
  style: Partial<Pick<Arrow, 'line' | 'direction'>>,
): DiagramContent {
  const current = content.arrows.find((arrow) => arrow.id === id);
  if (!current) return content;
  const next: Arrow = { ...current, ...style };
  if (next.line === current.line && next.direction === current.direction) return content;
  return { ...content, arrows: content.arrows.map((arrow) => (arrow.id === id ? next : arrow)) };
}
