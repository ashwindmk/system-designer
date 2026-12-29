import { renderToStaticMarkup } from 'react-dom/server';
import { outerFirst } from '../../domain/edit/boundaries';
import { endPoint, rectsOf } from '../../domain/edit/lineEnds';
import type { DiagramContent, DiagramNode } from '../../domain/model/diagram';
import type { RenderedSvg } from '../../domain/ports/ImageEncoder';
import { ArrowShape, arrowLabelRect, ConnectorShape } from './ArrowShape';
import { boundsOf } from './boundsOf';
import { NodeShape } from './NodeShape';
import { LIGHT_PALETTE } from './palette';
import { routeArrows } from './routeArrows';
import type { MeasureText } from './text';

const MARGIN = 20;

/** Characters that XML does not allow, even escaped; one of them would break the whole file. */
const INVALID_XML = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

/** Draws the whole diagram, which must not be empty, in the light theme. */
export function renderSvg(
  { nodes, arrows, lines }: DiagramContent,
  measure: MeasureText,
): RenderedSvg {
  const rects = rectsOf(nodes);
  const byArrow = routeArrows({ nodes, arrows }, rects);
  const routes = arrows.flatMap((arrow) => {
    const route = byArrow.get(arrow.id);
    return route ? [{ arrow, route }] : [];
  });

  const straight = lines.map((line) => {
    const [start, end] = [endPoint(line.start, rects), endPoint(line.end, rects)];
    const labelAt = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    return { line, route: { points: [start, end], labelAt } };
  });
  const connectors = [
    ...routes.map(({ arrow, route }) => ({ label: arrow.label, route })),
    ...straight.map(({ line, route }) => ({ label: line.label, route })),
  ];

  const content = boundsOf([
    ...nodes,
    ...connectors.flatMap(({ route }) => route.points.map((p) => ({ ...p, width: 0, height: 0 }))),
    ...connectors.flatMap(({ label, route }) => {
      const rect = arrowLabelRect(label, route.labelAt, measure);
      return rect ? [rect] : [];
    }),
  ]);
  const x = Math.floor(content.x - MARGIN);
  const y = Math.floor(content.y - MARGIN);
  const width = Math.ceil(content.width + 2 * MARGIN);
  const height = Math.ceil(content.height + 2 * MARGIN);

  // Same layers as the canvas: boundaries, then arrows, then everything else, then lines.
  const drawNodes = (layer: readonly DiagramNode[]) =>
    layer.map((node) => (
      <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
        <NodeShape node={node} palette={LIGHT_PALETTE} measure={measure} />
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
      {drawNodes(outerFirst(nodes))}
      {routes.map(({ arrow, route }) => (
        <ArrowShape
          key={arrow.id}
          {...arrow}
          route={route}
          palette={LIGHT_PALETTE}
          measure={measure}
        />
      ))}
      {drawNodes(nodes.filter((node) => node.type !== 'boundary'))}
      {straight.map(({ line, route }) => (
        <ConnectorShape
          key={line.id}
          {...line}
          route={route}
          palette={LIGHT_PALETTE}
          measure={measure}
        />
      ))}
    </svg>,
  );
  const pictures = nodes.flatMap((node) => ('source' in node ? [node.source] : []));
  return { markup: markup.replace(INVALID_XML, ''), pictures, width, height };
}
