import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { addNode } from '../../domain/edit/nodes';
import {
  type Arrow,
  EMPTY_CONTENT,
  type IconNode,
  type ImageNode,
  type Line,
  type MermaidNode,
  type TextNode,
} from '../../domain/model/diagram';
import { LOGO_NAMES } from '../../domain/model/iconNames';
import { NODE_TYPES, type NodeType } from '../../domain/model/nodeTypes';
import { APP_COLOURS_MARK } from '../../domain/ports/DiagramDrawer';
import { ArrowShape, ConnectorShape } from './ArrowShape';
import { createFittingSize } from './fittingSize';
import { iconLabel, searchIcons } from './iconSet';
import { recolour } from './mermaidColours';
import { NodeShape } from './NodeShape';
import { DARK_PALETTE, LIGHT_PALETTE } from './palette';
import type { Route } from './routeArrows';
import { type MeasureText, wrapText } from './text';

/** Types drawn without a picture. */
const NO_ICON: ReadonlySet<NodeType> = new Set([
  'requirements',
  'text',
  'table',
  'format',
  'code',
  'box',
  'round',
  'cloud',
]);
const measure: MeasureText = (text) => [...text].length * 10;
const ROUTE: Route = {
  points: [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
  ],
  labelAt: { x: 100, y: 0 },
};

describe('text wrapping', () => {
  test('breaks between words', () => {
    expect(wrapText('order service api', 130, 3, measure)).toEqual({
      lines: ['order service', 'api'],
      truncated: false,
    });
  });

  test('breaks a word that is wider than the line', () => {
    expect(wrapText('abcdefgh', 30, 3, measure).lines).toEqual(['abc', 'def', 'gh']);
  });

  test('ends with an ellipsis when there are too many lines', () => {
    expect(wrapText('one two three', 50, 2, measure)).toEqual({
      lines: ['one', 'two…'],
      truncated: true,
    });
  });

  test('handles empty text, emoji and widths below one character', () => {
    expect(wrapText('  ', 50, 2, measure).lines).toEqual([]);
    expect(wrapText('😀😀', 10, 2, measure).lines).toEqual(['😀', '😀']);
    expect(wrapText('abc', 5, 9, measure).lines).toEqual(['a', 'b', 'c']);
  });
});

describe('icon search', () => {
  test('finds icons by name or related word, in any case', () => {
    expect(searchIcons('PAYMENT')).toEqual(expect.arrayContaining(['creditCard', 'banknote']));
    expect(searchIcons('credit card')).toEqual(['creditCard']);
  });

  test('lists everything for no query and nothing for an unknown word', () => {
    expect(searchIcons(' ').length).toBeGreaterThanOrEqual(100);
    expect(searchIcons('qwerty')).toEqual([]);
  });

  test.each([
    'user',
    'mobile',
    'app',
    'web',
    'aws',
    'azure',
    'cloudfront',
    'redis',
    'kafka',
    'sqlite',
  ])('finds something for %s', (query) => {
    expect(searchIcons(query)).not.toEqual([]);
  });

  test('finds content delivery networks and Claude', () => {
    expect(searchIcons('cdn')).toEqual(['cdn', 'awsCloudfront', 'cloudflare']);
    expect(searchIcons('claude')).toEqual(['claude']);
    expect(searchIcons('anthropic')).toEqual(['claude']);
    expect(searchIcons('ai')).toContain('claude');
  });

  test('names icons in plain words', () => {
    expect(iconLabel('cdn')).toBe('CDN');
    expect(iconLabel('awsS3')).toBe('Amazon S3');
    expect(iconLabel('creditCard')).toBe('Credit card');
    expect(iconLabel('user')).toBe('User');
  });
});

describe('shapes', () => {
  test.each(NODE_TYPES.filter((type) => type !== 'image' && type !== 'mermaid'))(
    '%s draws its label in both palettes',
    (type) => {
      const [node] = addNode(EMPTY_CONTENT, { id: 'a', type, at: { x: 0, y: 0 } }).nodes;
      if (!node) throw new Error('No node');
      for (const palette of [LIGHT_PALETTE, DARK_PALETTE]) {
        const markup = renderToStaticMarkup(
          <NodeShape node={{ ...node, label: 'API' }} palette={palette} measure={measure} />,
        );
        expect(markup).toContain('API');
        expect(markup).toContain(palette.text);
        expect(markup.includes('<svg')).toBe(!NO_ICON.has(type));
      }
    },
  );

  describe('images', () => {
    const image: ImageNode = {
      id: 'a',
      type: 'image',
      source: 'data:image/png;base64,AAAA',
      label: '',
      ...{ x: 0, y: 0, width: 200, height: 100 },
      attached: false,
      boundaryId: null,
    };
    const draw = (node: ImageNode): string =>
      renderToStaticMarkup(<NodeShape node={node} palette={LIGHT_PALETTE} measure={measure} />);
    const relabel = (node: ImageNode, label: string): ImageNode => {
      const next = { ...node, label };
      return { ...next, ...createFittingSize(measure)(next, node) };
    };

    test('fill their shape with the whole picture', () => {
      expect(draw(image)).toContain('width="200" height="100" preserveAspectRatio="xMidYMid meet"');
    });

    test('keep the size of their picture when text is added and removed', () => {
      const labelled = relabel(image, 'Login page');
      expect(labelled).toMatchObject({ width: 200, height: 118 });
      expect(draw(labelled)).toContain('width="200" height="100"');
      expect(draw(labelled)).toContain('Login page');
      expect(relabel(labelled, '')).toEqual(image);
    });
  });

  test('drawings with their own colours lie on a light card in both themes, with their title below', () => {
    const drawing: MermaidNode = {
      id: 'a',
      type: 'mermaid',
      text: 'pie',
      source: 'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E',
      label: '',
      ...{ x: 0, y: 0, width: 200, height: 100 },
      attached: false,
      boundaryId: null,
    };
    const titled = { ...drawing, label: 'Orders' };
    const size = createFittingSize(measure)(titled, drawing);
    expect(size).toEqual({ width: 200, height: 118 });
    for (const palette of [LIGHT_PALETTE, DARK_PALETTE]) {
      const markup = renderToStaticMarkup(
        <NodeShape node={{ ...titled, ...size }} palette={palette} measure={measure} />,
      );
      expect(markup).toContain(`<rect width="200" height="100" rx="8" fill="#ffffff"`);
      expect(markup).toContain(drawing.source);
      expect(markup).toContain('Orders');
    }
  });

  test('drawings in the colours of the app follow its theme, without a card', () => {
    const svg = `<svg${APP_COLOURS_MARK} viewBox="0 0 9 9" style="--_b:var(--mermaid-mainBkg,#fff)"/>`;
    const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    expect(recolour(source, LIGHT_PALETTE)).toBe(source);
    expect(decodeURIComponent(recolour(source, DARK_PALETTE) ?? '')).toMatch(
      new RegExp(` style="[^"]*--mermaid-mainBkg:${DARK_PALETTE.surface};[^"]*--_b:var`),
    );
    expect(recolour(source.replace('data-colours', 'data-other'), DARK_PALETTE)).toBeNull();
  });

  describe('texts', () => {
    /** Letters are as wide as they are high. */
    const bySize: MeasureText = (text, _font, size = 14) => [...text].length * size;
    const fittingSize = createFittingSize(bySize);
    const text: TextNode = {
      ...{ id: 'a', type: 'text', label: 'Orders', attached: false, boundaryId: null },
      ...{ x: 0, y: 0, width: 160, height: 40, align: 'center' },
    };
    const draw = (node: TextNode): string =>
      renderToStaticMarkup(<NodeShape node={node} palette={LIGHT_PALETTE} measure={bySize} />);

    /** Every drawn part with its font size and weight. */
    const partsOf = (markup: string): readonly (readonly (string | undefined)[])[] =>
      [...markup.matchAll(/<tspan([^>]*)>([^<]*)</g)].map(([, attributes = '', words]) => [
        words,
        /font-size="([\d.]+)"/.exec(attributes)?.[1],
        /font-weight="(\d+)"/.exec(attributes)?.[1],
      ]);

    test('each heading has its own size and is bold', () => {
      const label = '# a\n## b\n### c\n#### d\n##### e\n###### f\ng';
      expect(partsOf(draw({ ...text, label, height: 400 }))).toEqual([
        ['a', '32', '700'],
        ['b', '26', '700'],
        ['c', '22', '700'],
        ['d', '18', '700'],
        ['e', '16', '700'],
        ['f', '16', '700'],
        ['g', '14', '400'],
      ]);
    });

    test('marks change the letters, and code has a background', () => {
      const markup = draw({ ...text, label: '*i* ~~s~~ `x y`', width: 400 });
      expect(markup).toMatch(/font-style="italic"[^>]*>i</);
      expect(markup).toMatch(/text-decoration="line-through"[^>]*>s</);
      expect(markup).toMatch(/font-family="Menlo[^>]*>x y</);
      expect(markup.match(/<rect/g)).toHaveLength(1);
      expect(markup).toContain(LIGHT_PALETTE.codeFill);
    });

    test.each([
      ['left', 20],
      ['center', 76],
      ['right', 132],
    ] as const)('items of a list aligned %s start at the same place', (align, x) => {
      // The longest item needs 20 for the bullet and 28 for its words.
      const markup = draw({ ...text, align, label: '- ab\n- c' });
      const starts = [...markup.matchAll(/<text x="(\d+)"[^>]*text-anchor="start"/g)];
      expect(starts.map(([, start]) => Number(start))).toEqual([x, x]);
      expect(markup.match(/•/g)).toHaveLength(2);
    });

    test('lines that do not fit are left out, and a title has all of the words', () => {
      const label = 'one\n\n- two\n- three';
      const cut = draw({ ...text, label, height: 44 });
      expect(partsOf(cut).map(([words]) => words)).toEqual(['one', 'two', '…']);
      expect(cut).toContain(`<title>${label}</title>`);
      expect(partsOf(draw({ ...text, label, height: 10 })).map(([words]) => words)).toEqual([
        'one',
        '…',
      ]);
      expect(draw({ ...text, label, height: 62 })).not.toContain('…');
    });

    test.each([
      ['left', 'start', 0],
      ['center', 'middle', 80],
      ['right', 'end', 160],
    ] as const)('aligned %s', (align, anchor, x) => {
      const markup = draw({ ...text, align });
      expect(markup).toContain(`text-anchor="${anchor}"`);
      expect(markup).toContain(`<text x="${x}"`);
    });

    test('keep a box that shows everything, and otherwise get wider before they get taller', () => {
      const size = (changes: Partial<TextNode>) => {
        const node = { ...text, ...changes };
        return fittingSize(node, node);
      };
      expect(size({})).toEqual({ width: 160, height: 40 });
      expect(size({ label: 'one two three four' })).toEqual({ width: 160, height: 40 });
      expect(size({ label: '# Orders' })).toEqual({ width: 192, height: 40 });
      const long = size({ label: '# one two three four five' });
      expect(long).toEqual({ width: 600, height: 80 });
      const grown = { ...text, label: '# one two three four five', ...long };
      expect(draw(grown)).not.toContain('…');
      expect(size({ label: 'x'.repeat(100) })).toEqual({ width: 600, height: 54 });
      expect(size({ label: '' })).toEqual({ width: 160, height: 40 });
      expect(size({ label: 'a\n\nb\nc' })).toEqual({ width: 160, height: 62 });
    });
  });

  describe('icons', () => {
    const icon: IconNode = {
      id: 'a',
      type: 'icon',
      icon: 'user',
      label: '',
      ...{ x: 0, y: 0, width: 40, height: 40 },
      attached: false,
      boundaryId: null,
    };
    const draw = (node: IconNode, palette = LIGHT_PALETTE): string =>
      renderToStaticMarkup(<NodeShape node={node} palette={palette} measure={measure} />);
    const sizeFor = createFittingSize(measure);
    const relabel = (node: IconNode, label: string): IconNode => {
      const next = { ...node, label };
      return { ...next, ...sizeFor(next, node) };
    };

    test('fill their box when they have no text', () => {
      expect(draw(icon)).toContain('width="40" height="40"');
      expect(draw(icon)).not.toContain('<text');
    });

    test.each(['db', 'orders service', 'a longer text on three lines'])(
      'keep the picture size when given the text "%s", and when it is removed',
      (label) => {
        const labelled = relabel(icon, label);
        expect(draw(labelled)).toContain('width="40" height="40"');
        expect(draw(labelled)).not.toContain('…');
        expect((labelled.width - icon.width) % 20).toBe(0);
        expect(relabel(labelled, '')).toEqual(icon);
      },
    );

    test('every logo is drawn, and its references stay within it', () => {
      for (const name of LOGO_NAMES) {
        const markup = draw({ ...icon, icon: name });
        const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
        const used = [...markup.matchAll(/(?:url\(#|href="#)([^)"]+)/g)].map(([, id]) => id);
        expect(markup.length, name).toBeGreaterThan(200);
        expect(ids.every((id) => id?.startsWith(`${name}-`))).toBe(true);
        expect(ids, name).toEqual(expect.arrayContaining(used));
      }
    });

    test('dark logos get a light tile on the dark canvas', () => {
      const { logoTile } = DARK_PALETTE;
      expect(draw({ ...icon, icon: 'kafka' }, DARK_PALETTE)).toContain(logoTile);
      expect(draw({ ...icon, icon: 'redis' }, DARK_PALETTE)).not.toContain(logoTile);
    });
  });

  const drawArrow = (line: Arrow['line'], direction: Arrow['direction'], label = ''): string =>
    renderToStaticMarkup(
      <ArrowShape
        label={label}
        line={line}
        direction={direction}
        route={ROUTE}
        palette={LIGHT_PALETTE}
        measure={measure}
      />,
    );

  test.each(['queue', 'distributedCache', 'distributedDatabase'] as const)(
    'the %s picture may be wider than its square',
    (type) => {
      const { nodes } = addNode(EMPTY_CONTENT, { id: 'wide', type, at: { x: 0, y: 0 } });
      const drawn = nodes.map((node) =>
        renderToStaticMarkup(<NodeShape node={node} palette={LIGHT_PALETTE} measure={measure} />),
      );
      expect(drawn.join()).toMatch(/<svg[^>]* overflow="visible"/);
    },
  );

  test('arrows show line style, direction and label', () => {
    expect(drawArrow('solid', 'oneWay')).not.toContain('stroke-dasharray');
    expect(drawArrow('dashed', 'oneWay')).toContain('stroke-dasharray');
    expect(drawArrow('solid', 'oneWay').match(/Z"/g)).toHaveLength(1);
    expect(drawArrow('solid', 'twoWay').match(/Z"/g)).toHaveLength(2);
    expect(drawArrow('solid', 'oneWay')).not.toContain('<text');
    expect(drawArrow('solid', 'oneWay', 'HTTP')).toContain('HTTP');
  });

  test('lines may run at any angle and need no arrowheads', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 30, y: 40 },
    ];
    const draw = (heads: Line['heads']): string =>
      renderToStaticMarkup(
        <ConnectorShape
          label=""
          line="solid"
          heads={heads}
          route={{ points, labelAt: { x: 15, y: 20 } }}
          palette={LIGHT_PALETTE}
          measure={measure}
        />,
      );
    expect(draw('none')).not.toContain('Z"');
    expect(draw('both').match(/Z"/g)).toHaveLength(2);
    // The base of the head is 10 back along the line and 5 to either side.
    expect(draw('end')).toContain('M30 40L20 35L28 29Z');
  });

  test('a shortened label keeps its full text as a tooltip', () => {
    expect(drawArrow('solid', 'oneWay', 'x'.repeat(60))).toContain(`<title>${'x'.repeat(60)}`);
  });
});
