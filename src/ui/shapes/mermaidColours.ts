import { APP_COLOURS_MARK } from '../../domain/ports/DiagramDrawer';
import { LIGHT_PALETTE, type Palette } from './palette';

/** The colours of the app, under the names of Mermaid's theme variables. */
export function mermaidColours(palette: Palette): Readonly<Record<string, string>> {
  const { canvas, surface, outline, text, arrow, boundaryFill, boundaryOutline } = palette;
  return {
    background: canvas,
    primaryColor: surface,
    primaryBorderColor: outline,
    primaryTextColor: text,
    textColor: text,
    titleColor: text,
    lineColor: arrow,
    arrowheadColor: arrow,
    mainBkg: surface,
    nodeBorder: outline,
    nodeTextColor: text,
    clusterBkg: boundaryFill,
    clusterBorder: boundaryOutline,
    edgeLabelBackground: canvas,
    actorBkg: surface,
    actorBorder: outline,
    actorTextColor: text,
    actorLineColor: outline,
    signalColor: arrow,
    signalTextColor: text,
    sequenceNumberColor: canvas,
    activationBkgColor: boundaryFill,
    activationBorderColor: outline,
    labelBoxBkgColor: surface,
    labelBoxBorderColor: outline,
    labelTextColor: text,
    loopTextColor: text,
    noteBkgColor: palette.noteFill,
    noteBorderColor: palette.icons.queue,
    noteTextColor: text,
    stateBkg: surface,
    erMarkerFill: canvas,
    rowOdd: surface,
    rowEven: boundaryFill,
  };
}

const ROOT_STYLE = encodeURIComponent(' style="');

/**
 * A drawing in the colours of `palette`, or null when it has colours of its own, which are made for
 * a light background. Drawings are stored in the light colours of the app. Mermaid lets variables
 * replace them, so no new drawing is needed.
 */
export function recolour(source: string, palette: Palette): string | null {
  if (!source.includes(encodeURIComponent(APP_COLOURS_MARK))) return null;
  if (palette === LIGHT_PALETTE) return source;
  const variables = Object.entries(mermaidColours(palette))
    .map(([name, colour]) => `--mermaid-${name}:${colour};`)
    .join('');
  return source.replace(ROOT_STYLE, (start) => start + encodeURIComponent(variables));
}
