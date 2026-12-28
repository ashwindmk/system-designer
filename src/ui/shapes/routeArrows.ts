import type { Arrow, ArrowId, NodeId, Point, Rect } from '../../domain/model/diagram';

export interface Route {
  readonly points: readonly Point[];
  readonly labelAt: Point;
}

/** Distance between neighbouring arrows on one side; leaves room for a one-line label. */
const PORT_SPACING = 20;
/** Keeps arrows off the corners of a node. */
const CORNER_INSET = 10;
/** Distance between the turns of neighbouring arrows. */
const TURN_SPACING = 12;
/** Straight run kept at both ends of a turning arrow, so the arrowhead has room. */
const END_RUN = 14;
/** A side shifts its arrows by up to this much to make them straight. */
const MAX_ALIGN_SHIFT = 30;

/** Coordinates along the direction of travel (`main`) and across it. */
interface Span {
  readonly mainStart: number;
  readonly mainEnd: number;
  readonly crossStart: number;
  readonly crossEnd: number;
}

interface Link {
  readonly id: ArrowId;
  readonly isHorizontal: boolean;
  /** 1 towards larger coordinates, -1 towards smaller. */
  readonly sign: 1 | -1;
  readonly source: End;
  readonly target: End;
}

/** Where an arrow meets a node. */
interface End {
  readonly nodeId: NodeId;
  readonly span: Span;
  /** Position across the direction of travel; assigned once all arrows of the side are known. */
  port: number;
}

/** One arrow as seen from one of its two nodes. */
interface Attachment {
  readonly link: Link;
  readonly near: End;
  readonly far: End;
}

const centre = ({ crossStart, crossEnd }: Span): number => (crossStart + crossEnd) / 2;

function toLink(arrow: Arrow, source: Rect, target: Rect): Link {
  const dx = target.x + target.width / 2 - (source.x + source.width / 2);
  const dy = target.y + target.height / 2 - (source.y + source.height / 2);
  const gapX = Math.abs(dx) - (source.width + target.width) / 2;
  const gapY = Math.abs(dy) - (source.height + target.height) / 2;
  const isHorizontal = gapX >= gapY;
  const toEnd = (nodeId: NodeId, { x, y, width, height }: Rect): End => {
    const [horizontal, vertical] = [
      [x, x + width],
      [y, y + height],
    ] as const;
    const [main, cross] = isHorizontal ? [horizontal, vertical] : [vertical, horizontal];
    const span = {
      mainStart: main[0],
      mainEnd: main[1],
      crossStart: cross[0],
      crossEnd: cross[1],
    };
    return { nodeId, span, port: centre(span) };
  };
  return {
    id: arrow.id,
    isHorizontal,
    sign: (isHorizontal ? dx : dy) >= 0 ? 1 : -1,
    source: toEnd(arrow.source, source),
    target: toEnd(arrow.target, target),
  };
}

/** Groups arrows by the side of the node they meet, at both of their ends. */
function groupBySide(links: readonly Link[]): readonly Attachment[][] {
  const sides = new Map<string, Attachment[]>();
  const attach = (link: Link, near: End, far: End, direction: number): void => {
    const key = JSON.stringify([near.nodeId, link.isHorizontal, direction]);
    const side = sides.get(key);
    if (side) side.push({ link, near, far });
    else sides.set(key, [{ link, near, far }]);
  };
  for (const link of links) {
    attach(link, link.source, link.target, link.sign);
    attach(link, link.target, link.source, -link.sign);
  }
  return [...sides.values()];
}

const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Spreads the arrows of one side evenly, in the order of the nodes they lead to. */
function assignPorts(side: Attachment[]): void {
  // Ends with the arrow's ID, so arrows between the same two nodes keep one order at both ends.
  side.sort(
    (a, b) =>
      centre(a.far.span) - centre(b.far.span) ||
      compareText(a.far.nodeId, b.far.nodeId) ||
      compareText(a.link.id, b.link.id),
  );
  const last = side.length - 1;
  for (const [index, { near }] of side.entries()) {
    const { crossStart, crossEnd } = near.span;
    const room = crossEnd - crossStart - 2 * CORNER_INSET;
    const spacing = last === 0 ? 0 : Math.min(PORT_SPACING, room / last);
    near.port = centre(near.span) + (index - last / 2) * spacing;
  }
}

/** Lines a side up with the only node it leads to, which removes small kinks. */
function straighten(side: readonly Attachment[]): void {
  const nodeId = side[0]?.far.nodeId;
  const canAlign = side.every(
    ({ near, far }) =>
      far.nodeId === nodeId &&
      Math.abs(far.port - near.port) <= MAX_ALIGN_SHIFT &&
      far.port >= near.span.crossStart + CORNER_INSET &&
      far.port <= near.span.crossEnd - CORNER_INSET,
  );
  if (!canAlign) return;
  for (const { near, far } of side) near.port = far.port;
}

const facingEdges = ({ source, target, sign }: Link): readonly [number, number] =>
  sign === 1
    ? [source.span.mainEnd, target.span.mainStart]
    : [source.span.mainStart, target.span.mainEnd];

/**
 * How far from the middle of the gap an arrow turns, measured away from the side's own node.
 * The outermost arrow turns first, so arrows of one side do not cross each other.
 */
function turnShift(side: readonly Attachment[], link: Link): number {
  const own = side.find((attachment) => attachment.link === link);
  if (!own) return 0;
  const direction = Math.sign(own.far.port - own.near.port);
  const turning = side.filter(({ near, far }) => Math.sign(far.port - near.port) === direction);
  const index = turning.indexOf(own);
  const last = turning.length - 1;
  const rank = direction < 0 ? index : last - index;
  const [start, end] = facingEdges(link);
  const room = Math.max(0, Math.abs(end - start) - 2 * END_RUN);
  const spacing = last === 0 ? 0 : Math.min(TURN_SPACING, room / last);
  return (rank - last / 2) * spacing;
}

function toRoute(link: Link, shift: number): Route {
  const { source, target, isHorizontal } = link;
  const toPoint = (main: number, cross: number): Point =>
    isHorizontal ? { x: main, y: cross } : { x: cross, y: main };
  const [start, end] = facingEdges(link);
  const middle = (start + end) / 2;
  const first = toPoint(start, source.port);
  const last = toPoint(end, target.port);
  if (source.port === target.port) {
    return { points: [first, last], labelAt: toPoint(middle, source.port) };
  }
  const turn = middle + shift;
  return {
    points: [first, toPoint(turn, source.port), toPoint(turn, target.port), last],
    labelAt: toPoint(turn, (source.port + target.port) / 2),
  };
}

/**
 * Right-angled routes between the facing sides of nodes. All arrows are routed together, so that
 * arrows sharing a side get their own place on it.
 */
export function routeArrows(
  nodes: ReadonlyMap<NodeId, Rect>,
  arrows: readonly Arrow[],
): ReadonlyMap<ArrowId, Route> {
  const links = arrows.flatMap((arrow) => {
    const source = nodes.get(arrow.source);
    const target = nodes.get(arrow.target);
    return source && target ? [toLink(arrow, source, target)] : [];
  });
  const sides = groupBySide(links);
  for (const side of sides) assignPorts(side);
  for (const side of sides) straighten(side);

  // The more crowded end decides where an arrow turns.
  const crowded = new Map<Link, Attachment[]>();
  for (const side of sides) {
    for (const { link } of side) {
      if (side.length > (crowded.get(link)?.length ?? 0)) crowded.set(link, side);
    }
  }
  return new Map(
    links.map((link) => {
      const side = crowded.get(link) ?? [];
      const isAtSource = side.some((own) => own.link === link && own.near === link.source);
      const awayFromSide = isAtSource ? link.sign : -link.sign;
      return [link.id, toRoute(link, awayFromSide * turnShift(side, link))];
    }),
  );
}
