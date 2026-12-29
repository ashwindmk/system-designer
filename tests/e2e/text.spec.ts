import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { box, deselect, dropShape, MOD, node, openDiagram, rename, tool } from './helpers';

const bar = (page: Page): Locator => page.getByRole('group', { name: 'Change text' });
const toolbar = (page: Page): Locator => page.getByRole('group', { name: 'Text format' });
const styleIn = (group: Locator): Locator => group.getByRole('combobox', { name: 'Text style' });
const alignIn = (group: Locator, name: string): Locator => group.getByRole('button', { name });
const drawn = (page: Page, label: string): Locator =>
  node(page, `Text: ${label}`).locator('svg text');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('a text becomes a heading from the bar above it, and undo takes it back', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  const text = node(page, 'Text: Text');
  const [shape, controls] = [await box(text), await box(bar(page))];
  expect(controls.y + controls.height).toBeLessThanOrEqual(shape.y);
  await expect(styleIn(bar(page))).toHaveValue('regular');
  await expect(alignIn(bar(page), 'Align centre')).toHaveAttribute('aria-pressed', 'true');
  for (const [name, size] of [
    ['Heading 1', '32'],
    ['Heading 2', '26'],
    ['Heading 3', '22'],
    ['Heading 4', '18'],
    ['Heading 5', '16'],
    ['Regular', '14'],
    ['Heading 1', '32'],
  ] as const) {
    await styleIn(bar(page)).selectOption({ label: name });
    await expect(drawn(page, 'Text')).toHaveAttribute('font-size', size);
  }
  await expect(styleIn(toolbar(page))).toHaveValue('h1');
  await tool(page, 'Undo').click();
  await expect(drawn(page, 'Text')).toHaveAttribute('font-size', '14');
});

test('a text is aligned within its box, which does not move', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  const text = node(page, 'Text: Text');
  const before = await box(text);
  const words = drawn(page, 'Text');
  await alignIn(bar(page), 'Align left').click();
  await expect.poll(async () => (await box(words)).x - before.x).toBeCloseTo(0, -1);
  await alignIn(bar(page), 'Align right').click();
  const right = async (): Promise<number> => {
    const { x, width } = await box(words);
    return before.x + before.width - x - width;
  };
  await expect.poll(right).toBeCloseTo(0, -1);
  await expect(alignIn(toolbar(page), 'Align right')).toHaveAttribute('aria-pressed', 'true');
  expect(await box(text)).toEqual(before);
});

test('quick clicks on the buttons above a node do not start editing', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  await alignIn(bar(page), 'Align left').dblclick();
  await expect(page.getByRole('textbox', { name: 'Label' })).toHaveCount(0);
  await dropShape(page, 'Shape', { x: 0, y: 200 });
  const shapes = page.getByRole('group', { name: 'Change shape' });
  await shapes.getByRole('button', { name: 'Round' }).dblclick();
  await expect(page.getByRole('textbox', { name: 'Label' })).toHaveCount(0);
});

test('a long heading shows in full and keeps its aligned side', async ({ page }) => {
  await dropShape(page, 'Text', { x: -100, y: 0 });
  await alignIn(bar(page), 'Align left').click();
  await styleIn(bar(page)).selectOption({ label: 'Heading 1' });
  const before = await box(node(page, 'Text: Text'));
  const label = 'How an order travels through the services of the shop';
  await rename(page, node(page, 'Text: Text'), label);
  const after = await box(node(page, `Text: ${label}`));
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.width).toBeGreaterThan(before.width);
  const words = await box(drawn(page, label));
  expect(words.x + words.width).toBeLessThanOrEqual(after.x + after.width + 1);
  await expect(drawn(page, label)).not.toContainText('…');
  expect(await drawn(page, label).locator('tspan').count()).toBeGreaterThan(1);
});

test('several texts change together, and show when they differ', async ({ page }) => {
  await dropShape(page, 'Text', { x: -200, y: 0 });
  await rename(page, node(page, 'Text: Text'), 'One');
  await deselect(page);
  await node(page, 'Text: One').click();
  await styleIn(bar(page)).selectOption({ label: 'Heading 3' });
  await dropShape(page, 'Text', { x: 200, y: 0 });
  await dropShape(page, 'Service', { x: 0, y: 200 });
  await page.keyboard.press(`${MOD}+a`);
  await expect(bar(page)).toHaveCount(0);
  await expect(styleIn(toolbar(page)).locator('option:checked')).toHaveText('Mixed');
  await styleIn(toolbar(page)).selectOption({ label: 'Heading 5' });
  await alignIn(toolbar(page), 'Align right').click();
  for (const label of ['One', 'Text']) {
    await expect(drawn(page, label)).toHaveAttribute('font-size', '16');
    await expect(drawn(page, label)).toHaveAttribute('text-anchor', 'end');
  }
});

test('the field looks like the text while it is edited', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  await styleIn(bar(page)).selectOption({ label: 'Heading 2' });
  await alignIn(bar(page), 'Align right').click();
  await node(page, 'Text: Text').dblclick();
  const field = page.getByRole('textbox', { name: 'Label' });
  await expect(field).toHaveCSS('font-size', '26px');
  await expect(field).toHaveCSS('font-weight', '700');
  await expect(field).toHaveCSS('text-align', 'right');
  const [controls, input] = [await box(bar(page)), await box(field)];
  expect(controls.y + controls.height).toBeLessThanOrEqual(input.y);
});

test('style and alignment are kept in copies, after a reload and in an export', async ({
  page,
}) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  await styleIn(bar(page)).selectOption({ label: 'Heading 1' });
  await alignIn(bar(page), 'Align left').click();
  await tool(page, 'Duplicate').click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(drawn(page, 'Text')).toHaveCount(2);
  for (const text of await drawn(page, 'Text').all()) {
    await expect(text).toHaveAttribute('font-size', '32');
    await expect(text).toHaveAttribute('text-anchor', 'start');
  }
  await tool(page, 'Export').click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'SVG' }).click();
  const svg = await readFile(await (await downloading).path(), 'utf8');
  expect(svg.match(/font-size="32" font-weight="700" text-anchor="start"/g)).toHaveLength(2);
});

test('a text from an earlier version looks as before', async ({ page }) => {
  const size = { x: 0, y: 0, width: 160, height: 40 };
  await openDiagram(page, { nodes: [{ id: 'a', type: 'text', label: 'Old', ...size }] });
  await expect(drawn(page, 'Old')).toHaveAttribute('font-size', '14');
  await expect(drawn(page, 'Old')).toHaveAttribute('text-anchor', 'middle');
});
