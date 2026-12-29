import type { IconName } from './iconNames';
import type { CodeLanguage, FormatLanguage } from './languages';
import type { NodeType } from './nodeTypes';

export type NodeId = string;
export type ArrowId = string;
export type LineId = string;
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

type PlainNode = NodeBase & {
  readonly type: Exclude<
    NodeType,
    | 'requirements'
    | 'icon'
    | 'image'
    | 'table'
    | 'format'
    | 'code'
    | 'mermaid'
    | 'boundary'
    | 'text'
  >;
};

export const OUTLINES = ['box', 'round', 'cloud'] as const;
export type Outline = (typeof OUTLINES)[number];
export type BoundaryNode = NodeBase & { readonly type: 'boundary'; readonly outline: Outline };

/** The outline of a node that can have any of them, or null for other nodes. */
export function outlineChoice(node: DiagramNode): Outline | null {
  if (node.type === 'boundary') return node.outline;
  return OUTLINES.find((outline) => outline === node.type) ?? null;
}

export const TEXT_STYLES = ['regular', 'h1', 'h2', 'h3', 'h4', 'h5'] as const;
export type TextStyle = (typeof TEXT_STYLES)[number];
export const TEXT_ALIGNS = ['left', 'center', 'right'] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];

export type TextNode = NodeBase & {
  readonly type: 'text';
  readonly style: TextStyle;
  readonly align: TextAlign;
};

export type IconNode = NodeBase & { readonly type: 'icon'; readonly icon: IconName };

/** `source` is a data address that holds the whole picture. */
export interface Picture {
  readonly source: string;
  readonly width: number;
  readonly height: number;
}

/** The picture is a PNG or JPEG. */
export type ImageNode = NodeBase & { readonly type: 'image'; readonly source: string };

/** The picture is an SVG drawn from `text`, kept so that showing it needs no Mermaid. */
export type MermaidNode = NodeBase & {
  readonly type: 'mermaid';
  readonly text: string;
  readonly source: string;
};

export interface Requirement {
  readonly text: string;
  readonly done: boolean;
}

export type RequirementsNode = NodeBase & {
  readonly type: 'requirements';
  readonly items: readonly Requirement[];
};

export const COLUMN_KEYS = ['none', 'primary', 'foreign', 'both'] as const;
export type ColumnKey = (typeof COLUMN_KEYS)[number];

export interface Column {
  readonly name: string;
  readonly dataType: string;
  /** Whether it is a primary key, a foreign key, both or neither. */
  readonly key: ColumnKey;
}

export type TableNode = NodeBase & { readonly type: 'table'; readonly columns: readonly Column[] };

/** `text` may be anything, such as a shortened example that is not valid in its language. */
export type FormatNode = NodeBase & {
  readonly type: 'format';
  readonly language: FormatLanguage;
  readonly text: string;
};
export type CodeNode = NodeBase & {
  readonly type: 'code';
  readonly language: CodeLanguage;
  readonly text: string;
};

export type DiagramNode =
  | PlainNode
  | BoundaryNode
  | TextNode
  | RequirementsNode
  | IconNode
  | ImageNode
  | TableNode
  | FormatNode
  | CodeNode
  | MermaidNode;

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

/** A free point, or a place on a shape as a share of its width and height. */
export type LineEnd =
  | { readonly kind: 'free'; readonly x: number; readonly y: number }
  | {
      readonly kind: 'stuck';
      readonly nodeId: NodeId;
      readonly across: number;
      readonly down: number;
    };

export const LINE_HEADS = ['none', 'end', 'both'] as const;
export type LineHeads = (typeof LINE_HEADS)[number];

/** Unlike an arrow, a line needs no shapes at its ends. */
export interface Line {
  readonly id: LineId;
  readonly start: LineEnd;
  readonly end: LineEnd;
  readonly label: string;
  readonly line: ArrowLine;
  readonly heads: LineHeads;
  /** The attached boundary that carries this line. */
  readonly boundaryId: NodeId | null;
}

export interface DiagramContent {
  readonly nodes: readonly DiagramNode[];
  readonly arrows: readonly Arrow[];
  readonly lines: readonly Line[];
}

export const EMPTY_CONTENT: DiagramContent = { nodes: [], arrows: [], lines: [] };

/** Arrows need nodes, so a diagram without nodes and lines has none. */
export const isEmpty = ({ nodes, lines }: DiagramContent): boolean =>
  nodes.length === 0 && lines.length === 0;

export const GRID = 10;
export const MAX_LABEL_LENGTH = 500;
export const MAX_CODE_LENGTH = 20_000;
export const MAX_ITEMS = 100;
export const MAX_COLUMNS = 200;
export const MAX_COLUMN_TEXT = 100;
export const MAX_NODE_SIZE = 10_000;
/** Of one picture, in characters. */
export const MAX_PICTURE_LENGTH = 1_500_000;
/** Of all pictures in a diagram, in characters. Leaves room for the rest in a backup file. */
export const MAX_PICTURES_LENGTH = 50 * 1024 * 1024;

export const picturesLength = ({ nodes }: DiagramContent): number =>
  nodes.reduce((sum, node) => sum + ('source' in node ? node.source.length : 0), 0);

export const snap = (value: number): number => Math.round(value / GRID) * GRID;
