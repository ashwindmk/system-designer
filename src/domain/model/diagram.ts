import type { IconName } from './iconNames';
import type { NodeType } from './nodeTypes';

export type NodeId = string;
export type ArrowId = string;
export type DiagramId = string;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect extends Point {
  readonly width: number;
  readonly height: number;
}

/** Position is absolute on the canvas, even when the node belongs to a boundary. */
interface NodeBase extends Rect {
  readonly id: NodeId;
  readonly label: string;
  /** Whether a boundary carries the nodes inside it. Always false for other types. */
  readonly attached: boolean;
  /** The attached boundary that carries this node, which may itself be a boundary. */
  readonly boundaryId: NodeId | null;
}

type PlainNode = NodeBase & { readonly type: Exclude<NodeType, 'icon'> };
export type IconNode = NodeBase & { readonly type: 'icon'; readonly icon: IconName };

export type DiagramNode = PlainNode | IconNode;

export type ArrowLine = 'solid' | 'dashed';
export type ArrowDirection = 'oneWay' | 'twoWay';

export interface Arrow {
  readonly id: ArrowId;
  readonly source: NodeId;
  readonly target: NodeId;
  readonly label: string;
  readonly line: ArrowLine;
  readonly direction: ArrowDirection;
}

export interface DiagramContent {
  readonly nodes: readonly DiagramNode[];
  readonly arrows: readonly Arrow[];
}

export const EMPTY_CONTENT: DiagramContent = { nodes: [], arrows: [] };

export const GRID = 10;
export const MAX_LABEL_LENGTH = 500;
export const MAX_NODE_SIZE = 10_000;

export const snap = (value: number): number => Math.round(value / GRID) * GRID;
