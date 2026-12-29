import { expect, type Locator, type Page } from '@playwright/test';

export const MOD = 'ControlOrMeta';

export const node = (page: Page, name: string): Locator =>
  page.getByRole('group', { name, exact: true });

export const arrows = (page: Page): Locator => page.locator('.react-flow__edge');

export const tool = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true });

export const shapeButton = (page: Page, name: string): Locator =>
  page.getByRole('navigation', { name: 'Shapes' }).getByRole('button', { name, exact: true });

export interface Point {
  readonly x: number;
  readonly y: number;
}

export async function box(locator: Locator): Promise<Point & { width: number; height: number }> {
  const bounds = await locator.boundingBox();
  if (!bounds) throw new Error('Element is not visible');
  return bounds;
}

export async function centre(locator: Locator): Promise<Point> {
  const { x, y, width, height } = await box(locator);
  return { x: x + width / 2, y: y + height / 2 };
}

export async function dragMouse(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // A drag starts on the first movement, and measures distance from there.
  await page.mouse.move(from.x + Math.sign(to.x - from.x), from.y + Math.sign(to.y - from.y));
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

/** Drags a shape from the palette to a position relative to the canvas centre. */
export async function dropShape(page: Page, name: string, offset: Point): Promise<void> {
  const canvas = page.locator('.canvas');
  const { width, height } = await box(canvas);
  await shapeButton(page, name).dragTo(canvas, {
    targetPosition: { x: width / 2 + offset.x, y: height / 2 + offset.y },
  });
}

/** Drops the Icon shape and chooses an icon by its full name. */
export async function dropIcon(page: Page, name: string, offset: Point): Promise<void> {
  await dropShape(page, 'Icon', offset);
  const dialog = page.getByRole('dialog', { name: 'Choose an icon' });
  await dialog.getByRole('searchbox').fill(name);
  await dialog.getByRole('button', { name, exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

/** Clears the selection by clicking a corner of the canvas. */
export async function deselect(page: Page): Promise<void> {
  const { x, y } = await box(page.locator('.canvas'));
  await page.mouse.click(x + 15, y + 15);
}

export async function connect(page: Page, from: Locator, to: Locator): Promise<void> {
  const { x, y, width, height } = await box(from);
  const target = await centre(to);
  await from.hover();
  await dragMouse(page, { x: x + width, y: y + height / 2 }, target);
}

export async function rename(page: Page, target: Locator, label: string): Promise<void> {
  await target.dblclick();
  const input = page.getByRole('textbox', { name: 'Label' });
  await input.fill(label);
  await input.press('Enter');
  await expect(input).toHaveCount(0);
}

const LINE = { label: '', line: 'solid', heads: 'none', boundaryId: null };

/** Opens a backup file with the given nodes, which start detached, arrows and lines. */
export async function openDiagram(
  page: Page,
  {
    nodes,
    arrows = [],
    lines = [],
  }: {
    readonly nodes: readonly object[];
    readonly arrows?: readonly object[];
    readonly lines?: readonly object[];
  },
): Promise<void> {
  const content = {
    nodes: nodes.map((item) => ({ attached: false, boundaryId: null, outline: 'box', ...item })),
    arrows,
    lines: lines.map((item) => ({ ...LINE, ...item })),
  };
  const file = { app: 'system-designer', schemaVersion: 4, name: 'Sample', content };
  await page.getByTitle('All diagrams').click();
  await page.getByLabel('Backup file').setInputFiles({
    name: 'sample.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.locator('.react-flow__node')).toHaveCount(nodes.length + lines.length);
}
