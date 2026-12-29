import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import type {
  Column,
  DiagramNode,
  FormatNode,
  RequirementsNode,
  TableNode,
} from '../../domain/model/diagram';
import { visibleRows } from './contentBlock';
import { createFittingSize } from './fittingSize';
import { NodeShape } from './NodeShape';
import { LIGHT_PALETTE } from './palette';
import { layOutItems } from './RequirementsShape';
import type { MeasureText } from './text';

const measure: MeasureText = (text) => [...text].length * 7;
const sizeFor = createFittingSize(measure);
const fittingSize = (node: DiagramNode) => sizeFor(node, node);

const table = (columns: readonly Column[], size = { width: 240, height: 60 }): TableNode => ({
  id: 't',
  type: 'table',
  label: 'orders',
  x: 0,
  y: 0,
  ...size,
  attached: false,
  boundaryId: null,
  columns,
});
const columns = (count: number, name = 'column'): readonly Column[] =>
  Array.from({ length: count }, (_, index) => ({
    name: `${name}${index}`,
    dataType: 'text',
    key: 'none',
  }));
const draw = (node: DiagramNode): string =>
  renderToStaticMarkup(<NodeShape node={node} palette={LIGHT_PALETTE} measure={measure} />);

describe('rows that fit', () => {
  test('are all shown when there is room', () => {
    expect(visibleRows(3, 200, 22)).toEqual({ shown: 3, hidden: 0 });
  });

  test('leave a line to say how many are hidden', () => {
    expect(visibleRows(10, 32 + 6 + 3 * 22, 22)).toEqual({ shown: 2, hidden: 8 });
    expect(visibleRows(5, 60, 22)).toEqual({ shown: 0, hidden: 5 });
  });
});

describe('tables', () => {
  test('show their name, columns, types and keys', () => {
    const markup = draw(
      table(
        [
          { name: 'order_id', dataType: 'uuid', key: 'both' },
          { name: 'total', dataType: 'numeric', key: 'none' },
        ],
        { width: 300, height: 90 },
      ),
    );
    for (const text of ['orders', 'order_id', 'uuid', 'PK FK', 'total', 'numeric']) {
      expect(markup).toContain(`>${text}<`);
    }
  });

  test.each([1, 7, 60])('at their fitting size show all %i columns', (count) => {
    const node = table(columns(count));
    const markup = draw({ ...node, ...fittingSize(node) });
    expect(markup).toContain(`>column${count - 1}<`);
    expect(markup).not.toContain('more');
  });

  test('stop growing at 60 rows and 600 px, and say what is hidden', () => {
    const node = table(columns(100, 'x'.repeat(95)));
    const size = fittingSize(node);
    expect(size).toEqual({ width: 600, height: 1360 });
    const markup = draw({ ...node, ...size });
    expect(markup).toContain('+ 41 more');
    expect(markup).toContain('…');
  });
});

describe('requirements', () => {
  const list = (texts: readonly string[], size = { width: 200, height: 80 }): RequirementsNode => {
    const { columns: _columns, ...base } = table([]);
    const items = texts.map((text, index) => ({ text, done: index === 0 }));
    return { ...base, ...size, type: 'requirements', label: 'Goals', items };
  };

  test('show numbered items, wrapped to the width', () => {
    const node = list(['short', 'a longer text that needs more than one line']);
    const markup = draw({ ...node, ...fittingSize(node) });
    for (const text of ['Goals', '1.', 'short', '2.']) expect(markup).toContain(`>${text}<`);
    expect(markup).toContain('>line<');
    expect(markup).not.toContain('+ ');
  });

  test('keep their width, and grow by whole items up to the limit', () => {
    expect(fittingSize(list(['a']))).toEqual({ width: 200, height: 70 });
    expect(fittingSize(list(['a', 'b']))).toEqual({ width: 200, height: 90 });
    const long = list(Array.from({ length: 100 }, (_, index) => `item ${index}`));
    expect(fittingSize(long)).toEqual({ width: 200, height: 1120 });
    expect(draw({ ...long, ...fittingSize(long) })).toMatch(/\+ \d+ more/);
  });

  test('say how many items are hidden', () => {
    const texts = ['a', 'b', 'c', 'd'];
    const hiddenAt = (height: number) => layOutItems(list(texts, { width: 200, height }), measure);
    expect(hiddenAt(60)).toMatchObject({ shown: [], hidden: 4 });
    expect(hiddenAt(110)).toMatchObject({ shown: [{ index: 0 }, { index: 1 }], hidden: 2 });
    expect(hiddenAt(142).hidden).toBe(0);
  });
});

describe('format blocks', () => {
  const textOf = (markup: string): string => markup.replaceAll(/<[^>]*>/g, '');
  const json = (text: string): FormatNode => {
    const { columns: _columns, ...base } = table([]);
    return { ...base, type: 'format', language: 'json', label: 'Payload', text };
  };

  test('keep their indentation, also for tabs', () => {
    const markup = draw({ ...json('{\n  "a": 1,\n\t"b": 2\n}'), height: 200 });
    expect(markup).toContain('>Payload<');
    expect(markup).toContain('>JSON<');
    expect(textOf(markup)).toContain('\u00a0\u00a0&quot;a&quot;:\u00a01,');
    expect(textOf(markup)).toContain('\u00a0\u00a0&quot;b&quot;:\u00a02');
  });

  test('are coloured, also when a line is cut', () => {
    const { name, string } = LIGHT_PALETTE.code;
    // 22 characters fit, of which the last is the ellipsis.
    const markup = draw({ ...json(`{"a": "${'x'.repeat(50)}"}`), width: 174, height: 200 });
    expect(markup).toContain(`<tspan fill="${name}">&quot;a&quot;</tspan>`);
    expect(markup).toContain(`<tspan fill="${string}">&quot;${'x'.repeat(14)}</tspan>`);
    expect(textOf(markup)).toContain(`${'x'.repeat(14)}…`);
  });

  test('at their fitting size show every line, up to 60', () => {
    const lines = (count: number) => Array.from({ length: count }, (_, i) => `line${i}`).join('\n');
    const short = json(lines(60));
    expect(draw({ ...short, ...fittingSize(short) })).toContain('>line59<');
    const long = json(lines(20_000));
    expect(draw({ ...long, ...fittingSize(long) })).toMatch(/\+ 199\d\d more/);
  });
});
