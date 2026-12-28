import { renderToStaticMarkup } from 'react-dom/server';
import type { DiagramContent, Rect } from '../../domain/model/diagram';
import type { RenderedSvg } from '../../domain/ports/ImageEncoder';
import { ArrowShape, arrowLabelRect } from './ArrowShape';
import { NodeShape } from './NodeShape';
import { LIGHT_PALETTE } from './palette';
import { pairOffset, routeArrow } from './routeArrow';
import type { MeasureText } from './text';

const MARGIN = 20;

/** Characters that XML does not allow, even escaped; one of them would break the whole file. */
const INVALID_XML = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

function boundsOf(rects: readonly Rect[]): Rect {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, y, width, height } of rects) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + width);
    bottom = Math.max(bottom, y + height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Draws the whole diagram, which must have at least one node, in the light theme. */
export function renderSvg({ nodes, arrows }: DiagramContent, measure: MeasureText): RenderedSvg {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const routes = arrows.flatMap((arrow) => {
    const source = byId.get(arrow.source);
    const target = byId.get(arrow.target);
    if (!source || !target) return [];
    return [{ arrow, route: routeArrow(source, target, pairOffset(arrow, arrows)) }];
  });

  const content = boundsOf([
    ...nodes,
    ...routes.flatMap(({ route }) => route.points.map((p) => ({ ...p, width: 0, height: 0 }))),
    ...routes.flatMap(({ arrow, route }) => {
      const rect = arrowLabelRect(arrow.label, route.labelAt, measure);
      return rect ? [rect] : [];
    }),
  ]);
  const x = Math.floor(content.x - MARGIN);
  const y = Math.floor(content.y - MARGIN);
  const width = Math.ceil(content.width + 2 * MARGIN);
  const height = Math.ceil(content.height + 2 * MARGIN);

  // Same layers as the canvas: boundaries, then arrows, then everything else.
  const drawNodes = (boundaries: boolean) =>
    nodes
      .filter((node) => (node.type === 'boundary') === boundaries)
      .map((node) => (
        <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
          <NodeShape {...node} palette={LIGHT_PALETTE} measure={measure} />
        </g>
      ));

  const markup = renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="System design diagram"
      width={width}
      height={height}
      viewBox={`${x} ${y} ${width} ${height}`}
    >
      <rect x={x} y={y} width={width} height={height} fill={LIGHT_PALETTE.canvas} />
      {drawNodes(true)}
      {routes.map(({ arrow, route }) => (
        <ArrowShape
          key={arrow.id}
          {...arrow}
          route={route}
          palette={LIGHT_PALETTE}
          measure={measure}
        />
      ))}
      {drawNodes(false)}
    </svg>,
  );
  return { markup: markup.replace(INVALID_XML, ''), width, height };
}
