import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  arrows,
  box,
  centre,
  connect,
  deselect,
  dragMouse,
  dropIcon,
  dropShape,
  MOD,
  node,
  openDiagram,
  rename,
  shapeButton,
  tool,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(shapeButton(page, 'Service')).toBeVisible();
});

test.describe('shapes', () => {
  test('palette offers every tool in order, in sections', async ({ page }) => {
    const list = page.getByRole('navigation', { name: 'Tools' });
    const sections = {
      Notes: ['Requirements', 'Text'],
      Shapes: ['Shape', 'Boundary', 'Line', 'Icon', 'Image'],
      Components: [
        'Client',
        'CDN',
        'Proxy',
        'Reverse Proxy',
        'Load Balancer',
        'API Gateway',
        'Cache',
        'Distributed Cache',
        'Service',
        'Worker',
        'Database',
        'Distributed Database',
        'Search Index',
        'Queue',
        'Object Storage',
        'External System',
      ],
      'Code and data': ['Table', 'Format', 'Code', 'Mermaid'],
    };
    await expect(list.getByRole('region')).toHaveCount(4);
    await expect(list.getByRole('heading')).toHaveCount(0);
    await expect(list.getByRole('button')).toHaveText(Object.values(sections).flat());
    for (const [name, tools] of Object.entries(sections)) {
      await expect(list.getByRole('region', { name }).getByRole('button')).toHaveText(tools);
    }
    const cutOff = await page
      .getByRole('navigation', { name: 'Tools' })
      .evaluate((list) => list.scrollWidth - list.clientWidth);
    expect(cutOff).toBe(0);
  });

  test('every tool can be reached in a short window, by mouse and keyboard', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 600 });
    const last = shapeButton(page, 'Mermaid');
    await expect(last).not.toBeInViewport();
    await shapeButton(page, 'Requirements').hover();
    await page.mouse.wheel(0, 2000);
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('contentinfo')).toBeInViewport({ ratio: 1 });
    await last.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

    await page.mouse.move(200, 100);
    await shapeButton(page, 'Requirements').focus();
    await expect(shapeButton(page, 'Requirements')).toBeInViewport({ ratio: 1 });
    await shapeButton(page, 'Table').focus();
    await expect(shapeButton(page, 'Table')).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Enter');
    await expect(node(page, 'Table: table_name')).toHaveCount(1);
  });

  test('dragging from the palette adds the shape where it is dropped', async ({ page }) => {
    await dropShape(page, 'Database', { x: 100, y: -50 });
    const canvas = await centre(page.locator('.canvas'));
    const dropped = await centre(node(page, 'Database: Database'));
    expect(Math.abs(dropped.x - canvas.x - 100)).toBeLessThanOrEqual(6);
    expect(Math.abs(dropped.y - canvas.y + 50)).toBeLessThanOrEqual(6);
  });

  test('every component of the way to a service has its own symbol', async ({ page }) => {
    const names = ['CDN', 'Proxy', 'Reverse Proxy', 'API Gateway', 'Worker', 'Search Index'];
    for (const [index, name] of names.entries()) {
      await dropShape(page, name, { x: (index % 3) * 220 - 220, y: index < 3 ? -100 : 100 });
      await expect(node(page, `${name}: ${name}`).locator('svg svg')).toHaveCount(1);
    }
    await rename(page, node(page, 'CDN: CDN'), 'Pictures');
    await expect(node(page, 'CDN: Pictures')).toBeVisible();
  });

  test('can be added with the keyboard', async ({ page }) => {
    await shapeButton(page, 'Queue').focus();
    await page.keyboard.press('Enter');
    await expect(node(page, 'Queue: Queue')).toBeVisible();
  });

  test('dragging moves on the grid and one undo reverses the whole drag', async ({ page }) => {
    await dropShape(page, 'Service', { x: 0, y: 0 });
    const service = node(page, 'Service: Service');
    const before = await box(service);
    const start = await centre(service);
    await dragMouse(page, start, { x: start.x + 103, y: start.y + 58 });
    const after = await box(service);
    expect(after.x - before.x).toBeCloseTo(100, 0);
    expect(after.y - before.y).toBeCloseTo(60, 0);
    await tool(page, 'Undo').click();
    await expect.poll(async () => (await box(service)).x).toBeCloseTo(before.x, 0);
    await expect(service).toBeVisible();
  });

  test('resizing keeps the minimum size and is undone in one step', async ({ page }) => {
    await dropShape(page, 'Service', { x: 0, y: 0 });
    const service = node(page, 'Service: Service');
    const { x, y, width, height } = await box(service);
    await dragMouse(
      page,
      { x: x + width, y: y + height },
      { x: x + width + 60, y: y + height + 40 },
    );
    await expect.poll(async () => (await box(service)).width).toBeCloseTo(width + 60, 0);
    const grown = await box(service);
    await dragMouse(page, { x: x + grown.width, y: y + grown.height }, { x: x + 5, y: y + 5 });
    await expect.poll(async () => (await box(service)).width).toBeCloseTo(80, 0);
    expect((await box(service)).height).toBeCloseTo(60, 0);
    await tool(page, 'Undo').click();
    await expect.poll(async () => (await box(service)).width).toBeCloseTo(grown.width, 0);
  });
});

test.describe('labels', () => {
  test.beforeEach(async ({ page }) => {
    await dropShape(page, 'Service', { x: 0, y: 0 });
    await node(page, 'Service: Service').dblclick();
  });

  test('Enter saves', async ({ page }) => {
    await page.keyboard.type('Orders');
    await page.keyboard.press('Enter');
    await expect(node(page, 'Service: Orders')).toBeVisible();
  });

  test('Escape cancels', async ({ page }) => {
    await page.keyboard.type('Orders');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(node(page, 'Service: Service')).toBeVisible();
  });

  test('clicking away saves', async ({ page }) => {
    await page.keyboard.type('Orders');
    await deselect(page);
    await expect(node(page, 'Service: Orders')).toBeVisible();
  });

  test('shortcuts do not fire while typing', async ({ page }) => {
    await page.keyboard.type('Orders');
    await page.keyboard.press('Backspace');
    await page.keyboard.press(`${MOD}+a`);
    await page.keyboard.press(`${MOD}+d`);
    await page.keyboard.press('Enter');
    await expect(node(page, 'Service: Order')).toHaveCount(1);
    await expect(page.locator('.react-flow__node')).toHaveCount(1);
  });
});

test.describe('arrows', () => {
  test.beforeEach(async ({ page }) => {
    await dropShape(page, 'Service', { x: -200, y: 0 });
    await dropShape(page, 'Database', { x: 200, y: 0 });
    await deselect(page);
  });

  test('connect two shapes, follow a moved one, and vanish with it', async ({ page }) => {
    const database = node(page, 'Database: Database');
    await connect(page, node(page, 'Service: Service'), database);
    await expect(arrows(page)).toHaveCount(1);

    const line = arrows(page).locator('.arrow-hit-area');
    const before = await line.getAttribute('d');
    const start = await centre(database);
    await dragMouse(page, start, { x: start.x + 50, y: start.y + 150 });
    await expect(line).not.toHaveAttribute('d', before ?? '');
    // One straight line, although the shapes no longer line up.
    await expect(line).toHaveAttribute('d', /^M[^L]+L[^L]+$/);

    await page.keyboard.press('Delete');
    await expect(database).toHaveCount(0);
    await expect(arrows(page)).toHaveCount(0);
    await page.keyboard.press(`${MOD}+z`);
    await expect(database).toBeVisible();
    await expect(arrows(page)).toHaveCount(1);
  });

  test('dropping a connection on empty canvas creates nothing', async ({ page }) => {
    const service = node(page, 'Service: Service');
    const { x, y, width, height } = await box(service);
    await service.hover();
    await dragMouse(page, { x: x + width, y: y + height / 2 }, { x: x + width, y: y + 300 });
    await expect(arrows(page)).toHaveCount(0);
  });

  test('can be dashed, two-way and labelled', async ({ page }) => {
    const canvas = await box(page.locator('.canvas'));
    await connect(page, node(page, 'Service: Service'), node(page, 'Database: Database'));
    await tool(page, 'Dashed line (asynchronous)').click();
    expect(await box(page.locator('.canvas'))).toEqual(canvas);
    await tool(page, 'Two-way').click();
    await expect(tool(page, 'Two-way')).toHaveAttribute('aria-pressed', 'true');
    await expect(arrows(page).locator('path[stroke-dasharray]')).toHaveCount(1);
    await expect(arrows(page).locator('path[fill^="#"]')).toHaveCount(2);

    await arrows(page).getByText('Add text').click();
    await page.keyboard.type('SQL');
    await page.keyboard.press('Enter');
    await expect(arrows(page)).toContainText('SQL');
    await expect(arrows(page)).not.toContainText('Add text');

    const a = await centre(node(page, 'Service: Service'));
    const b = await centre(node(page, 'Database: Database'));
    await page.mouse.dblclick((a.x + b.x) / 2, (a.y + b.y) / 2);
    await expect(page.getByRole('textbox', { name: 'Label' })).toHaveValue('SQL');
    await page.keyboard.press('Escape');
  });
});

test('an arrow without text offers a spot for it on hover', async ({ page }) => {
  await dropShape(page, 'Service', { x: -200, y: 0 });
  await dropShape(page, 'Database', { x: 200, y: 0 });
  await deselect(page);
  await connect(page, node(page, 'Service: Service'), node(page, 'Database: Database'));
  await deselect(page);
  const spot = arrows(page).locator('.add-text-spot');
  await expect(spot).toHaveCSS('opacity', '0');
  const from = await box(node(page, 'Service: Service'));
  await page.mouse.move(from.x + from.width + 40, from.y + from.height / 2);
  await expect(spot).toHaveCSS('opacity', '1');
});

test.describe('selection', () => {
  test.beforeEach(async ({ page }) => {
    await dropShape(page, 'Service', { x: -200, y: 0 });
    await dropShape(page, 'Database', { x: 200, y: 0 });
    await deselect(page);
  });

  test('shift-click selects several shapes, which move together', async ({ page }) => {
    const service = node(page, 'Service: Service');
    const database = node(page, 'Database: Database');
    await service.click();
    await database.click({ modifiers: ['Shift'] });
    const [serviceBefore, databaseBefore] = [await box(service), await box(database)];
    const start = await centre(database);
    await dragMouse(page, start, { x: start.x, y: start.y + 100 });
    // A group follows the pointer to within one grid step.
    const moved = (await box(service)).y - serviceBefore.y;
    expect(Math.abs(moved - 100)).toBeLessThanOrEqual(10.5);
    expect(moved % 10).toBeCloseTo(0, 0);
    expect((await box(database)).y - databaseBefore.y).toBeCloseTo(moved, 0);
  });

  test('dragging a box selects shapes, which delete together', async ({ page }) => {
    const service = await box(node(page, 'Service: Service'));
    const database = await box(node(page, 'Database: Database'));
    await dragMouse(
      page,
      { x: service.x - 20, y: service.y - 40 },
      { x: database.x + database.width + 20, y: database.y + database.height + 40 },
    );
    await page.keyboard.press('Backspace');
    await expect(page.locator('.react-flow__node')).toHaveCount(0);
  });

  test('keyboard shortcuts select, copy, paste, duplicate, undo and redo', async ({ page }) => {
    const all = page.locator('.react-flow__node');
    await page.keyboard.press(`${MOD}+a`);
    await page.keyboard.press(`${MOD}+c`);
    await page.keyboard.press(`${MOD}+v`);
    await expect(all).toHaveCount(4);
    await page.keyboard.press(`${MOD}+d`);
    await expect(all).toHaveCount(6);
    await page.keyboard.press(`${MOD}+z`);
    await expect(all).toHaveCount(4);
    await page.keyboard.press(`${MOD}+Shift+z`);
    await expect(all).toHaveCount(6);
  });

  test('arrow keys move the selection', async ({ page }) => {
    const service = node(page, 'Service: Service');
    await service.click();
    const before = await box(service);
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await box(service)).x - before.x).toBeCloseTo(10, 0);
    await tool(page, 'Undo').click();
    await expect.poll(async () => (await box(service)).x - before.x).toBeCloseTo(0, 0);
  });
});

test('a new boundary moves alone, even when placed over a shape', async ({ page }) => {
  await dropShape(page, 'Service', { x: 0, y: 0 });
  await dropShape(page, 'Boundary', { x: 0, y: 0 });
  const boundary = node(page, 'Boundary: Boundary');
  const service = node(page, 'Service: Service');
  const [outer, inner] = [await box(boundary), await box(service)];
  const grip = { x: outer.x + 60, y: outer.y + outer.height - 30 };
  await dragMouse(page, grip, { x: grip.x + 50, y: grip.y + 40 });
  await expect.poll(async () => (await box(boundary)).x - outer.x).toBeCloseTo(50, 0);
  expect(await box(service)).toEqual(inner);
});

test('a boundary inside another moves with it, or alone', async ({ page }) => {
  await openDiagram(page, {
    nodes: [
      { id: 'in', type: 'boundary', label: 'Subnet', x: 60, y: 60, width: 200, height: 160 },
      { id: 'out', type: 'boundary', label: 'VPC', x: 0, y: 0, width: 400, height: 300 },
      { id: 'a', type: 'service', label: 'API', x: 80, y: 110, width: 160, height: 80 },
    ],
  });
  const [outer, inner, api] = [
    node(page, 'Boundary: VPC'),
    node(page, 'Boundary: Subnet'),
    node(page, 'Service: API'),
  ];
  for (const boundary of [outer, inner]) {
    await boundary.getByRole('button', { name: 'Move with shapes inside' }).click();
  }
  const start = await Promise.all([outer, inner, api].map(box));
  const shifts = async () =>
    (await Promise.all([outer, inner, api].map(box))).map(({ x, y }, index) => [
      Math.round(x - (start[index]?.x ?? 0)),
      Math.round(y - (start[index]?.y ?? 0)),
    ]);
  const { x, y } = await box(outer);
  await dragMouse(page, { x: x + 330, y: y + 250 }, { x: x + 380, y: y + 290 });
  await expect.poll(shifts).toEqual([
    [50, 40],
    [50, 40],
    [50, 40],
  ]);
  const grip = await box(inner);
  const from = { x: grip.x + 100, y: grip.y + 35 };
  await dragMouse(page, from, { x: from.x + 30, y: from.y + 20 });
  await expect.poll(shifts).toEqual([
    [50, 40],
    [80, 60],
    [80, 60],
  ]);
});

test.describe('icons', () => {
  const choose = (page: Page): Locator => page.getByRole('dialog', { name: 'Choose an icon' });

  test('are chosen when added, or not added at all', async ({ page }) => {
    await dropShape(page, 'Icon', { x: 100, y: -50 });
    await expect(choose(page).getByRole('searchbox')).toBeFocused();
    await page.keyboard.type('nothing like this');
    await expect(choose(page).getByText('No icons found')).toBeVisible();
    // In most browsers, Escape first clears a search field that has text.
    await choose(page).getByRole('searchbox').clear();
    await page.keyboard.press('Escape');
    await expect(choose(page)).toHaveCount(0);
    await expect(page.locator('.react-flow__node')).toHaveCount(0);

    await dropIcon(page, 'Redis', { x: 100, y: -50 });
    const icon = node(page, 'Icon: Redis');
    const [canvas, dropped] = [await centre(page.locator('.canvas')), await centre(icon)];
    expect(Math.abs(dropped.x - canvas.x - 100)).toBeLessThanOrEqual(6);
    expect(Math.abs(dropped.y - canvas.y + 50)).toBeLessThanOrEqual(6);
    await tool(page, 'Undo').click();
    await expect(icon).toHaveCount(0);
  });

  test('are replaced in one undoable step', async ({ page }) => {
    await dropIcon(page, 'User', { x: 0, y: 0 });
    await tool(page, 'Change icon').click();
    const dialog = page.getByRole('dialog', { name: 'Change icon' });
    await dialog.getByRole('searchbox').fill('billing');
    await dialog.getByRole('button', { name: 'Credit card' }).click();
    await expect(node(page, 'Icon: Credit card')).toBeVisible();
    await tool(page, 'Undo').click();
    await expect(node(page, 'Icon: User')).toBeVisible();
  });

  test('have optional text, which leaves the picture in place', async ({ page }) => {
    await dropIcon(page, 'Kafka', { x: 0, y: 0 });
    const picture = page.locator('.react-flow__node .shape > svg svg').first();
    const before = await box(picture);
    await rename(page, node(page, 'Icon: Kafka'), 'Order events');
    const labelled = node(page, 'Icon: Order events');
    await expect(labelled.locator('text')).toHaveText('Order events');
    const after = await box(picture);
    for (const side of ['x', 'y', 'width', 'height'] as const) {
      expect(after[side]).toBeCloseTo(before[side], 0);
    }
    await rename(page, labelled, '');
    await expect(node(page, 'Icon: Kafka').locator('text')).toHaveCount(0);
  });

  test('can be added with the keyboard, and connected', async ({ page }) => {
    await shapeButton(page, 'Icon').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.type('fingerprint');
    await choose(page).getByRole('button', { name: 'Fingerprint' }).focus();
    await page.keyboard.press('Enter');
    await dropShape(page, 'Service', { x: 200, y: 0 });
    await deselect(page);
    await connect(page, node(page, 'Icon: Fingerprint'), node(page, 'Service: Service'));
    await expect(arrows(page)).toHaveCount(1);
  });
});

test.describe('tables', () => {
  const dialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Edit table' });

  test('columns are added, reordered and removed in one undoable step', async ({ page }) => {
    await dropShape(page, 'Table', { x: 0, y: 0 });
    await node(page, 'Table: table_name').dblclick();
    await dialog(page).getByLabel('Table name').fill('orders');
    for (const name of ['total', 'customer_id', 'note']) {
      await dialog(page).getByRole('button', { name: 'Add column' }).click();
      await page.keyboard.type(name);
    }
    await dialog(page).getByLabel('Type of total').fill('numeric');
    await dialog(page).getByLabel('Key of customer_id').selectOption('FK');
    await dialog(page).getByRole('button', { name: 'Move customer_id up' }).click();
    await dialog(page).getByRole('button', { name: 'Remove note' }).click();
    await dialog(page).getByRole('button', { name: 'Add column' }).click();
    await dialog(page).getByRole('button', { name: 'Save' }).click();
    await expect(dialog(page)).toHaveCount(0);

    const table = node(page, 'Table: orders');
    await expect(table.locator('tspan')).toHaveText([
      'orders',
      'PK',
      'id',
      'uuid',
      'FK',
      'customer_id',
      '',
      '',
      'total',
      'numeric',
    ]);
    await tool(page, 'Undo').click();
    await expect(node(page, 'Table: table_name')).not.toContainText('total');
  });

  test('Escape cancels, and pressing outside saves', async ({ page }) => {
    await dropShape(page, 'Table', { x: 0, y: 0 });
    await tool(page, 'Edit contents').click();
    await dialog(page).getByLabel('Table name').fill('wrong');
    await page.keyboard.press('Escape');
    await expect(node(page, 'Table: table_name')).toBeVisible();

    await tool(page, 'Edit contents').click();
    await dialog(page).getByLabel('Table name').fill('right');
    await page.mouse.click(5, 300);
    await expect(dialog(page)).toHaveCount(0);
    await expect(node(page, 'Table: right')).toBeVisible();
  });

  test('can be edited with the keyboard alone', async ({ page }) => {
    await dropShape(page, 'Table', { x: 0, y: 0 });
    await tool(page, 'Edit contents').focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page).getByLabel('Table name')).toBeFocused();
    await page.keyboard.type('users');
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(node(page, 'Table: users')).toBeVisible();
    await expect(tool(page, 'Edit contents')).toBeFocused();
  });
});

test.describe('lines', () => {
  const line = (page: Page, name = 'Line'): Locator => node(page, name);
  const end = (page: Page, which: 'start' | 'end'): Locator => page.locator(`[data-end=${which}]`);

  /** By click: WebKit does not report the first press after a drop, which would be on an end. */
  const addLine = (page: Page): Promise<void> => shapeButton(page, 'Line').click();

  /** Both ends of the only line, relative to a shape, in screen pixels. */
  const endsFrom = async (page: Page, shape: Locator): Promise<number[]> => {
    const { x, y } = await box(shape);
    return line(page)
      .locator('.arrow-hit-area')
      .evaluate(
        (path, corner) => {
          if (!(path instanceof SVGPathElement)) throw new Error('Not a path');
          const matrix = path.getScreenCTM() ?? undefined;
          return [0, path.getTotalLength()].flatMap((length) => {
            const point = path.getPointAtLength(length).matrixTransform(matrix);
            return [Math.round(point.x - corner.x), Math.round(point.y - corner.y)];
          });
        },
        { x, y },
      );
  };

  const near = (actual: readonly number[], expected: readonly number[]): void => {
    for (const [index, value] of expected.entries()) {
      expect(Math.abs((actual[index] ?? Number.NaN) - value)).toBeLessThanOrEqual(1);
    }
  };

  test('can be drawn anywhere, moved whole, and undone', async ({ page }) => {
    await dropShape(page, 'Line', { x: 0, y: 0 });
    await dropShape(page, 'Service', { x: -300, y: -200 });
    const service = node(page, 'Service: Service');
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = await endsFrom(page, service);
    expect([x2 - x1, y2 - y1]).toEqual([160, 0]);

    const corner = await box(service);
    await page.mouse.click(corner.x + x1 + 20, corner.y + y1);
    const tip = await centre(end(page, 'end'));
    await dragMouse(page, tip, { x: tip.x + 40, y: tip.y + 100 });
    near(await endsFrom(page, service), [x1, y1, x2 + 40, y2 + 100]);

    const first = await centre(end(page, 'start'));
    const grip = { x: first.x + 50, y: first.y + 25 };
    await dragMouse(page, grip, { x: grip.x - 30, y: grip.y + 60 });
    near(await endsFrom(page, service), [x1 - 30, y1 + 60, x2 + 10, y2 + 160]);

    await tool(page, 'Undo').click();
    await tool(page, 'Undo').click();
    near(await endsFrom(page, service), [x1, y1, x2, y2]);
  });

  test('an end lands where it is released, even before the last move is drawn', async ({
    page,
  }) => {
    await dropShape(page, 'Service', { x: -300, y: -200 });
    await addLine(page);
    const service = node(page, 'Service: Service');
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = await endsFrom(page, service);
    const tip = await centre(end(page, 'end'));
    await page.mouse.move(tip.x, tip.y);
    await page.mouse.down();
    // Both events in one go leave no time to draw in between, as on a slow computer.
    await end(page, 'end').evaluate(
      (handle, to) => {
        for (const type of ['pointermove', 'pointerup']) {
          handle.dispatchEvent(new PointerEvent(type, { bubbles: true, ...to }));
        }
      },
      { clientX: tip.x + 40, clientY: tip.y + 100 },
    );
    await page.mouse.up();
    await expect(tool(page, 'Undo')).toBeEnabled();
    near(await endsFrom(page, service), [x1, y1, x2 + 40, y2 + 100]);
  });

  test('an empty part of the box around a line does not react', async ({ page }) => {
    await openDiagram(page, {
      nodes: [{ id: 'a', type: 'service', label: 'A', x: 150, y: 20, width: 160, height: 80 }],
      lines: [
        { id: 'l', start: { kind: 'free', x: 0, y: 0 }, end: { kind: 'free', x: 400, y: 300 } },
      ],
    });
    const service = node(page, 'Service: A');
    const { x, y } = await centre(service);
    await page.mouse.click(x + 40, y - 20);
    await expect(tool(page, 'Duplicate')).toBeEnabled();
    await expect(tool(page, 'Dashed line')).toHaveCount(0);
  });

  test('an end sticks to a shape and follows it when moved and resized', async ({ page }) => {
    await dropShape(page, 'Service', { x: 250, y: 150 });
    await addLine(page);
    const service = node(page, 'Service: Service');
    const tip = await centre(end(page, 'end'));
    const target = await box(service);
    await page.mouse.move(tip.x, tip.y);
    await page.mouse.down();
    await page.mouse.move(target.x + 4, target.y + 40, { steps: 5 });
    await expect(page.locator('.stick-target')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.locator('.stick-target')).toHaveCount(0);
    near((await endsFrom(page, service)).slice(2), [0, 40]);

    const start = await centre(service);
    await dragMouse(page, start, { x: start.x + 60, y: start.y - 90 });
    near((await endsFrom(page, service)).slice(2), [0, 40]);

    const { x, y, width, height } = await box(service);
    await dragMouse(page, { x: x + width, y: y + height }, { x: x + width, y: y + height + 80 });
    await expect.poll(async () => (await box(service)).height).toBeCloseTo(160, 0);
    near((await endsFrom(page, service)).slice(2), [0, 80]);

    await page.keyboard.press('Delete');
    await expect(service).toHaveCount(0);
    await expect(line(page)).toHaveCount(1);
  });

  test('Alt keeps an end from sticking, and Escape cancels a drag', async ({ page }) => {
    await dropShape(page, 'Service', { x: 250, y: 150 });
    await addLine(page);
    const service = node(page, 'Service: Service');
    const before = await endsFrom(page, service);
    const tip = await centre(end(page, 'end'));
    const target = await centre(service);
    await page.mouse.move(tip.x, tip.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 5 });
    await expect(page.locator('.stick-target')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.stick-target')).toHaveCount(0);
    await page.mouse.up();
    expect(await endsFrom(page, service)).toEqual(before);

    await page.keyboard.down('Alt');
    await dragMouse(page, tip, target);
    await page.keyboard.up('Alt');
    near((await endsFrom(page, service)).slice(2), [80, 40]);
    await dragMouse(page, target, { x: target.x, y: target.y + 150 });
  });

  test('have a style and an optional label', async ({ page }) => {
    await dropShape(page, 'Line', { x: 0, y: 0 });
    await expect(line(page).locator('path[fill^="#"]')).toHaveCount(0);
    await tool(page, 'Dashed line').click();
    await tool(page, 'Arrowheads at both ends').click();
    await expect(line(page).locator('path[stroke-dasharray]')).toHaveCount(1);
    await expect(line(page).locator('path[fill^="#"]')).toHaveCount(2);
    await line(page).getByText('Add text').click();
    await page.keyboard.type('replicates');
    await page.keyboard.press('Enter');
    await expect(line(page, 'Line: replicates')).toContainText('replicates');
    await tool(page, 'Duplicate').click();
    await expect(line(page, 'Line: replicates')).toHaveCount(2);
  });

  test('move with an attached boundary around them', async ({ page }) => {
    await openDiagram(page, {
      nodes: [
        { id: 'b', type: 'boundary', label: 'VPC', x: 0, y: 0, width: 400, height: 300 },
        { id: 'a', type: 'service', label: 'A', x: 700, y: 0, width: 160, height: 80 },
      ],
      lines: [
        { id: 'l', start: { kind: 'free', x: 50, y: 100 }, end: { kind: 'free', x: 200, y: 200 } },
      ],
    });
    const boundary = node(page, 'Boundary: VPC');
    await boundary.getByRole('button', { name: 'Move with shapes inside' }).click();
    const before = await endsFrom(page, boundary);
    const { x, y } = await box(boundary);
    const scale = (await box(boundary)).width / 400;
    const grip = { x: x + 300 * scale, y: y + 60 * scale };
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x - 40, grip.y + 50, { steps: 5 });
    near(await endsFrom(page, boundary), before);
    await page.mouse.up();
    near(await endsFrom(page, boundary), before);
    await expect.poll(async () => (await box(boundary)).y - y).toBeGreaterThan(30);
  });
});

test.describe('requirements', () => {
  const dialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Edit requirements' });

  test('are written, reordered and removed in one undoable step', async ({ page }) => {
    await dropShape(page, 'Requirements', { x: 0, y: 0 });
    const before = await box(node(page, 'Requirements: Requirements'));
    await node(page, 'Requirements: Requirements').dblclick();
    await dialog(page).getByLabel('Title').fill('Goals');
    await dialog(page).getByLabel('Text of requirement 1').fill('Users can pay');
    for (const text of ['Works offline', 'Remove me', 'p95 under 300 ms']) {
      await page.keyboard.press('Enter');
      await page.keyboard.type(text);
    }
    await page.keyboard.press('Enter');
    await dialog(page).getByRole('button', { name: 'Remove requirement 3' }).click();
    await dialog(page).getByRole('button', { name: 'Move requirement 2 up' }).click();
    await dialog(page).getByLabel('Done: requirement 1').check();
    await page.keyboard.press(`${MOD}+Enter`);

    const block = node(page, 'Requirements: Goals');
    await expect(block.locator('tspan')).toHaveText([
      'Goals',
      '1.',
      'Works offline',
      '2.',
      'Users can pay',
      '3.',
      'p95 under 300 ms',
    ]);
    await expect(block.getByRole('checkbox', { checked: true })).toHaveAccessibleName(
      'Works offline',
    );
    expect((await box(block)).height).toBeGreaterThan(before.height);
    await tool(page, 'Undo').click();
    await expect(node(page, 'Requirements: Requirements')).toContainText('First requirement');
  });

  test('are ticked on the canvas without moving or opening the block', async ({ page }) => {
    await dropShape(page, 'Requirements', { x: 0, y: 0 });
    const block = node(page, 'Requirements: Requirements');
    const before = await box(block);
    const item = block.getByRole('checkbox', { name: 'First requirement' });
    await item.click();
    await expect(item).toBeChecked();
    await item.dblclick();
    await expect(item).toBeChecked();
    await expect(dialog(page)).toHaveCount(0);
    const from = await centre(item);
    await dragMouse(page, from, { x: from.x + 80, y: from.y + 60 });
    expect(await box(block)).toEqual(before);
    for (let i = 0; i < 3; i++) await tool(page, 'Undo').click();
    await expect(item).not.toBeChecked();
  });

  test('Escape cancels', async ({ page }) => {
    await dropShape(page, 'Requirements', { x: 0, y: 0 });
    await tool(page, 'Edit contents').click();
    await dialog(page).getByLabel('Title').fill('wrong');
    await page.keyboard.press('Escape');
    await expect(node(page, 'Requirements: Requirements')).toBeVisible();
  });
});

test.describe('format and code blocks', () => {
  const dialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Edit format' });
  const lines = (page: Page, name: string): Locator =>
    node(page, `Format: ${name}`).locator('text > tspan');

  test('valid JSON is tidied and the block grows, in one undoable step', async ({ page }) => {
    await dropShape(page, 'Format', { x: 0, y: 0 });
    const before = await box(node(page, 'Format: Payload'));
    await node(page, 'Format: Payload').dblclick();
    await dialog(page).getByLabel('Title').fill('Order');
    await dialog(page)
      .getByRole('textbox', { name: 'Content' })
      .fill('{"id":12345678901234567890,"items":[1,2,3],"paid":true}');
    await dialog(page).getByRole('button', { name: 'Save' }).click();
    await expect(lines(page, 'Order')).toHaveCount(11);
    await expect(lines(page, 'Order').nth(3)).toContainText('12345678901234567890');
    expect((await box(node(page, 'Format: Order'))).height).toBeGreaterThan(before.height);
    await tool(page, 'Undo').click();
    expect((await box(node(page, 'Format: Payload'))).height).toBeCloseTo(before.height, 0);
  });

  test('invalid JSON is explained and kept as typed', async ({ page }) => {
    await dropShape(page, 'Format', { x: 0, y: 0 });
    await tool(page, 'Edit contents').click();
    const field = dialog(page).getByRole('textbox', { name: 'Content' });
    await field.fill('{ "id": 1, ... }');
    await expect(dialog(page).getByText('Not valid JSON, kept as typed')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+Enter');
    await expect(lines(page, 'Payload').nth(2)).toHaveText('{ "id": 1, ... }');
  });

  test('the language can be changed, and only JSON is tidied', async ({ page }) => {
    await dropShape(page, 'Code', { x: 0, y: 0 });
    const block = node(page, 'Code: Code');
    await expect(block).toContainText('JavaScript');
    await block.dblclick();
    const edit = page.getByRole('dialog', { name: 'Edit code' });
    await edit.getByLabel('Language').selectOption('Python');
    await edit.getByRole('textbox', { name: 'Content' }).fill('def get(id):\n    return {"a":1}');
    await expect(edit.getByRole('status')).toHaveText('');
    await edit.getByRole('button', { name: 'Save' }).click();
    await expect(block.locator('text > tspan')).toHaveText([
      'Code',
      'Python',
      'def get(id):',
      'return {"a":1}',
    ]);
    await tool(page, 'Undo').click();
    await expect(block).toContainText('JavaScript');
  });

  test('the editor colours its text while typing and by language', async ({ page }) => {
    await dropShape(page, 'Code', { x: 0, y: 0 });
    await tool(page, 'Edit contents').click();
    const edit = page.getByRole('dialog', { name: 'Edit code' });
    const field = edit.getByRole('textbox', { name: 'Content' });
    const colour = (text: string): Promise<string> =>
      edit
        .locator('.code-colours span')
        .getByText(text, { exact: true })
        .evaluate((element) => getComputedStyle(element).color);
    await field.fill('');
    await page.keyboard.type('return # 1');
    const [keyword, number] = [await colour('return'), await colour('1')];
    expect(keyword).not.toBe(number);
    await edit.getByLabel('Language').selectOption('Python');
    await expect(edit.locator('.code-colours')).toHaveText('return # 1');
    expect(await colour('return')).toBe(keyword);
    expect(await colour('# 1')).not.toBe(number);
  });

  test('the colours stay under the letters when the editor scrolls', async ({ page }) => {
    await dropShape(page, 'Code', { x: 0, y: 0 });
    await tool(page, 'Edit contents').click();
    const edit = page.getByRole('dialog', { name: 'Edit code' });
    const field = edit.getByRole('textbox', { name: 'Content' });
    const rows = Array.from({ length: 80 }, (_, row) => `${row}\t${'wide '.repeat(60)}"end"`);
    await field.fill(rows.join('\n'));
    const copy = edit.locator('.code-colours pre');
    const sizes = await field.evaluate(
      (area, height) => {
        area.scrollTo(area.scrollWidth, area.scrollHeight);
        const style = getComputedStyle(area);
        const padding =
          Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
        return { text: area.scrollHeight - padding, copy: height };
      },
      await copy.evaluate((element) => element.scrollHeight),
    );
    expect(sizes.text).toBeCloseTo(sizes.copy, 0);

    // The end of the last line is at the bottom right of what the field shows.
    const area = await box(field);
    // The copy follows one frame later.
    await expect(async () => {
      const last = await box(copy.getByText('"end"').last());
      expect(last.x + last.width).toBeLessThanOrEqual(area.x + area.width);
      expect(last.x + last.width).toBeGreaterThan(area.x + area.width - 40);
      expect(last.y + last.height).toBeLessThanOrEqual(area.y + area.height);
      expect(last.y + last.height).toBeGreaterThan(area.y + area.height - 40);
    }).toPass({ timeout: 5000 });
  });

  test('Enter and Tab type, Shift+Tab leaves the field and Escape cancels', async ({
    page,
    browserName,
  }) => {
    await dropShape(page, 'Format', { x: 0, y: 0 });
    await tool(page, 'Edit contents').click();
    const field = dialog(page).getByRole('textbox', { name: 'Content' });
    await field.fill('');
    await page.keyboard.type('[');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('1');
    await expect(field).toHaveValue('[\n  1');
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
    await expect(dialog(page).getByLabel('Language')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(lines(page, 'Payload').nth(3)).toContainText('"id": 1');
  });
});

test.describe('alignment guides', () => {
  const size = { width: 160, height: 80 };

  test.beforeEach(async ({ page }) => {
    // The positions are off the 10 px grid, so only a guide can bring the shapes together.
    await openDiagram(page, {
      nodes: [
        { id: 'a', type: 'service', label: 'A', x: 3, y: 0, ...size },
        { id: 'b', type: 'service', label: 'B', x: 300, y: 204, ...size },
        { id: 'c', type: 'service', label: 'C', x: 300, y: 344, ...size },
      ],
    });
  });

  /** Drags by the given distance and holds. */
  const drag = async (page: Page, target: Locator, dx: number, dy: number): Promise<void> => {
    const { x, y } = await centre(target);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 2, y + 2);
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
  };

  test('snap a dragged shape to another one and vanish on drop', async ({ page }) => {
    const [a, b] = [node(page, 'Service: A'), node(page, 'Service: B')];
    const target = await box(a);
    await drag(page, b, -294, -20);
    await expect(page.locator('.guides line')).toHaveCount(1);
    await expect.poll(async () => (await box(b)).x).toBeCloseTo(target.x, 0);
    await page.mouse.up();
    await expect(page.locator('.guides line')).toHaveCount(0);
    expect((await box(b)).x).toBeCloseTo(target.x, 0);

    await tool(page, 'Undo').click();
    await expect.poll(async () => (await box(b)).x - target.x).toBeCloseTo(297, 0);
  });

  test('align the box around several shapes', async ({ page }) => {
    const [a, b, c] = ['A', 'B', 'C'].map((name) => node(page, `Service: ${name}`)) as [
      Locator,
      Locator,
      Locator,
    ];
    await b.click();
    await c.click({ modifiers: ['Shift'] });
    await drag(page, c, -294, -20);
    await page.mouse.up();
    const target = await box(a);
    expect((await box(b)).x).toBeCloseTo(target.x, 0);
    expect((await box(c)).x).toBeCloseTo(target.x, 0);
  });

  test('are ignored, with the grid, while Alt is held', async ({ page }) => {
    const [a, b] = [node(page, 'Service: A'), node(page, 'Service: B')];
    await page.keyboard.down('Alt');
    await drag(page, b, -294, -21);
    await expect(page.locator('.guides line')).toHaveCount(0);
    await page.mouse.up();
    await page.keyboard.up('Alt');
    const offset = (await box(b)).x - (await box(a)).x;
    expect(Math.abs(offset - 3)).toBeLessThanOrEqual(2);
    expect(offset).toBeGreaterThan(0.5);
  });
});

/** Of the selected boundary or plain shape. */
const changeShape = (page: Page, name: string): Promise<void> =>
  page.getByRole('group', { name: 'Change shape' }).getByRole('button', { name }).click();

test('an arrow ends on the outline of a round shape and a cloud', async ({ page }) => {
  await dropShape(page, 'Shape', { x: -250, y: 0 });
  await changeShape(page, 'Round');
  await dropShape(page, 'Shape', { x: 200, y: 200 });
  await changeShape(page, 'Cloud');
  await dropShape(page, 'Shape', { x: 200, y: -200 });
  await deselect(page);
  const [round, cloud] = [node(page, 'Round: Shape'), node(page, 'Cloud: Shape')];
  await connect(page, round, cloud);
  await connect(page, round, node(page, 'Box: Shape'));
  await expect(arrows(page)).toHaveCount(2);

  // Both leave off centre, where the oval lies inside its rectangle.
  const { x, width } = await box(round);
  for (const arrow of await arrows(page).locator('.arrow-hit-area').all()) {
    const start = await arrow.evaluate((path) => {
      if (!(path instanceof SVGPathElement)) throw new Error('Not a path');
      const point = path.getPointAtLength(0).matrixTransform(path.getScreenCTM() ?? undefined);
      return point.x;
    });
    expect(start).toBeLessThan(x + width - 1);
    expect(start).toBeGreaterThan(x + width / 2);
  }
});

test('a boundary can be round or a cloud, and still carries its contents', async ({ page }) => {
  await dropShape(page, 'Service', { x: 0, y: 0 });
  await dropShape(page, 'Boundary', { x: 0, y: 0 });
  const boundary = node(page, 'Boundary: Boundary');
  const service = node(page, 'Service: Service');
  await tool(page, 'Round outline').click();
  await expect(tool(page, 'Round outline')).toHaveAttribute('aria-pressed', 'true');
  await expect(boundary.locator('ellipse')).toHaveCount(1);
  await tool(page, 'Cloud outline').click();
  await expect(boundary.locator('ellipse')).toHaveCount(0);

  await boundary.getByRole('button', { name: 'Move with shapes inside' }).click();
  const [outer, inner] = [await box(boundary), await box(service)];
  const grip = { x: outer.x + outer.width / 2, y: outer.y + outer.height - 40 };
  await dragMouse(page, grip, { x: grip.x + 50, y: grip.y + 40 });
  await expect.poll(async () => (await box(service)).x - inner.x).toBeCloseTo(50, 0);

  await boundary.dblclick({ position: { x: outer.width / 2, y: outer.height - 40 } });
  await page.keyboard.type('Internet');
  await page.keyboard.press('Enter');
  await expect(node(page, 'Boundary: Internet')).toBeVisible();

  // The new name, the move, the attaching and the cloud.
  for (let i = 0; i < 4; i++) await tool(page, 'Undo').click();
  await expect(boundary.locator('ellipse')).toHaveCount(1);
});

test('a selected boundary has buttons above it that change its shape', async ({ page }) => {
  await dropShape(page, 'Boundary', { x: 0, y: 0 });
  await dropShape(page, 'Service', { x: 0, y: 0 });
  await deselect(page);
  const boundary = node(page, 'Boundary: Boundary');
  const buttons = page.getByRole('group', { name: 'Change shape' });
  await expect(buttons).toHaveCount(0);

  await boundary.click({ position: { x: 30, y: 60 } });
  const [shape, bar] = [await box(boundary), await box(buttons)];
  expect(bar.y + bar.height).toBeLessThanOrEqual(shape.y);
  await buttons.getByRole('button', { name: 'Cloud' }).click();
  await expect(boundary.locator('.shape')).toHaveAttribute('data-outline', 'cloud');
  await expect(buttons.getByRole('button', { name: 'Cloud' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await buttons.getByRole('button', { name: 'Round' }).click();
  await expect(boundary.locator('.shape')).toHaveAttribute('data-outline', 'round');
  await tool(page, 'Undo').click();
  await expect(boundary.locator('.shape')).toHaveAttribute('data-outline', 'cloud');

  await page.getByRole('button', { name: 'Zoom Out' }).click();
  await expect.poll(async () => (await box(boundary)).width).toBeLessThan(shape.width - 10);
  expect((await box(buttons)).height).toBeCloseTo(bar.height, 0);
});

test('a plain shape changes between box, round and cloud, also several at once', async ({
  page,
}) => {
  await dropShape(page, 'Shape', { x: -200, y: 0 });
  await rename(page, node(page, 'Box: Shape'), 'Start');
  await node(page, 'Box: Start').click();
  await changeShape(page, 'Cloud');
  await expect(node(page, 'Cloud: Start')).toBeVisible();
  await tool(page, 'Undo').click();
  await expect(node(page, 'Box: Start')).toBeVisible();

  await dropShape(page, 'Shape', { x: 200, y: 0 });
  await page.keyboard.press(`${MOD}+a`);
  await expect(page.getByRole('group', { name: 'Change shape' })).toHaveCount(0);
  await tool(page, 'Round outline').click();
  await expect(node(page, 'Round: Start')).toBeVisible();
  await expect(node(page, 'Round: Shape')).toBeVisible();

  await deselect(page);
  await dropShape(page, 'Service', { x: 0, y: 200 });
  await expect(page.getByRole('group', { name: 'Change shape' })).toHaveCount(0);
});

test('a boundary is renamed at its title', async ({ page }) => {
  await dropShape(page, 'Boundary', { x: 0, y: 0 });
  const boundary = node(page, 'Boundary: Boundary');
  const outer = await box(boundary);
  await boundary.dblclick();
  const input = await box(page.getByRole('textbox', { name: 'Label' }));
  expect(input.x - outer.x).toBeLessThan(40);
  expect(input.y - outer.y).toBeLessThan(10);
  expect(input.height).toBeLessThan(40);
  await page.keyboard.type('VPC');
  await page.keyboard.press('Enter');
  await expect(node(page, 'Boundary: VPC')).toBeVisible();
});

test('an attached boundary carries its contents and releases a shape dragged out', async ({
  page,
}) => {
  await dropShape(page, 'Service', { x: -100, y: 0 });
  await dropShape(page, 'Boundary', { x: -100, y: 0 });
  await deselect(page);
  const boundary = node(page, 'Boundary: Boundary');
  const service = node(page, 'Service: Service');
  const attach = boundary.getByRole('button', { name: 'Move with shapes inside' });
  await expect(attach).toHaveAttribute('aria-pressed', 'false');
  await attach.click();
  await expect(attach).toHaveAttribute('aria-pressed', 'true');

  const corner = await box(boundary);
  const before = await box(service);
  const grip = { x: corner.x + 60, y: corner.y + corner.height - 30 };
  await dragMouse(page, grip, { x: grip.x + 50, y: grip.y + 40 });
  await expect.poll(async () => (await box(service)).x - before.x).toBeCloseTo(50, 0);

  const start = await centre(service);
  await dragMouse(page, start, { x: start.x + 320, y: start.y });
  const outside = await box(service);
  await dragMouse(page, { x: grip.x + 50, y: grip.y + 40 }, grip);
  await expect.poll(async () => (await box(boundary)).x).toBeCloseTo(corner.x, 0);
  expect((await box(service)).x).toBeCloseTo(outside.x, 0);

  await page.keyboard.press('Delete');
  await expect(boundary).toHaveCount(0);
  await expect(service).toBeVisible();
});

test('zoom stays within its limits, scrolling pans and Fit shows everything', async ({ page }) => {
  await dropShape(page, 'Service', { x: 0, y: 0 });
  const service = node(page, 'Service: Service');
  const zoom = async (): Promise<number> => (await box(service)).width / 160;

  const zoomIn = page.getByRole('button', { name: 'Zoom In' });
  const zoomOut = page.getByRole('button', { name: 'Zoom Out' });
  while (await zoomIn.isEnabled()) {
    await zoomIn.click();
    await page.waitForTimeout(30);
  }
  expect(await zoom()).toBeCloseTo(4, 1);
  while (await zoomOut.isEnabled()) {
    await zoomOut.click();
    await page.waitForTimeout(30);
  }
  expect(await zoom()).toBeCloseTo(0.1, 1);

  const before = await box(service);
  const canvas = await centre(page.locator('.canvas'));
  await page.mouse.move(canvas.x, canvas.y);
  await page.mouse.wheel(0, 300);
  await expect.poll(async () => (await box(service)).y).toBeLessThan(before.y - 50);

  await page.getByRole('button', { name: 'Fit View' }).click();
  await expect.poll(zoom).toBeCloseTo(1, 1);
  await expect(service).toBeInViewport({ ratio: 1 });
});

test('renaming one shape leaves others unchanged', async ({ page }) => {
  await dropShape(page, 'Service', { x: -200, y: 0 });
  await dropShape(page, 'Service', { x: 200, y: 0 });
  await rename(page, node(page, 'Service: Service').first(), 'API');
  await expect(node(page, 'Service: API')).toHaveCount(1);
  await expect(node(page, 'Service: Service')).toHaveCount(1);
});

test('Space + drag pans, and Ctrl/Cmd + scroll zooms', async ({ page }) => {
  await dropShape(page, 'Service', { x: 0, y: 0 });
  await deselect(page);
  const service = node(page, 'Service: Service');
  const before = await box(service);
  const empty = { x: before.x - 100, y: before.y - 100 };
  await page.mouse.move(empty.x, empty.y);
  await page.keyboard.down('Space');
  await dragMouse(page, empty, { x: empty.x + 60, y: empty.y + 40 });
  await page.keyboard.up('Space');
  await expect.poll(async () => (await box(service)).x - before.x).toBeGreaterThan(50);
  expect((await box(service)).width).toBeCloseTo(before.width, 0);

  await page.keyboard.down(MOD);
  // The page may handle a scroll later than the key events around it, so the key stays down.
  await expect(async () => {
    await page.mouse.wheel(0, -100);
    const zoomed = async (): Promise<number> => (await box(service)).width;
    await expect.poll(zoomed, { timeout: 1000 }).toBeGreaterThan(before.width + 5);
  }).toPass({ timeout: 5000 });
  await page.keyboard.up(MOD);
});
