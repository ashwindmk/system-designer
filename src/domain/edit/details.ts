import type { DiagramContent, NodeId } from '../model/diagram';
import type { IconName } from '../model/iconNames';

// Like every edit, these return the same object when they change nothing.

export function setIcon(content: DiagramContent, id: NodeId, icon: IconName): DiagramContent {
  const current = content.nodes.find((node) => node.id === id);
  if (current?.type !== 'icon' || current.icon === icon) return content;
  const next = { ...current, icon };
  return { ...content, nodes: content.nodes.map((node) => (node === current ? next : node)) };
}
