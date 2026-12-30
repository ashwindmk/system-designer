import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { box, deselect, dropShape, MOD, node, openDiagram, tool } from './helpers';

const bar = (page: Page): Locator => page.getByRole('group', { name: 'Change text' });
const toolbar = (page: Page): Locator => page.getByRole('group', { name: 'Text format' });
const alignIn = (group: Locator, name: string): Locator => group.getByRole('button', { name });
const drawn = (page: Page, label: string): Locator =>
  node(page, `Text: ${label}`).locator('svg text');

const field = (page: Page): Locator => page.getByRole('textbox', { name: 'Label' });

/** Types new words into a text. Enter starts a new line there, so another key saves them. */
async function write(page: Page, text: Locator, words: string): Promise<void> {
  await text.dblclick();
  await field(page).fill(words);
  await field(page).press(`${MOD}+Enter`);
  await expect(field(page)).toHaveCount(0);
}

const NOTE = `# Cache
Keeps **hot** orders, *not* ~~all~~ of them, in \`redis\`

- Read
  1. Look here
  2. Then in the database
- Write`;

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('a text is drawn as markdown, and undo takes it back', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  const text = node(page, 'Text: Text');
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await write(page, text, NOTE);
  const words = page.locator('.shape[data-type="text"] svg');
  const part = (name: string): Locator => words.locator('tspan').getByText(name, { exact: true });
  await expect(part('Cache')).toHaveAttribute('font-size', '32');
  await expect(part('hot')).toHaveAttribute('font-weight', '700');
  await expect(part('not')).toHaveAttribute('font-style', 'italic');
  await expect(part('all')).toHaveAttribute('text-decoration', 'line-through');
  await expect(part('redis')).toHaveAttribute('font-family', /Menlo/);
  for (const marker of ['•', '1.', '2.']) {
    await expect(words.getByText(marker, { exact: true }).first()).toBeVisible();
  }
  await expect(words).not.toContainText('…');
  await expect(words).not.toContainText('#');
  await tool(page, 'Undo').click();
  await expect(drawn(page, 'Text')).toHaveText('Text');
});

test('Enter starts a new line in a text, and Escape cancels', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  await node(page, 'Text: Text').dblclick();
  await expect(field(page)).toHaveAccessibleDescription('# heading **bold** *italic* - list');
  await field(page).fill('One');
  await field(page).press('Enter');
  await field(page).pressSequentially('Two');
  await expect(field(page)).toHaveValue('One\nTwo');
  await field(page).press('Escape');
  await expect(drawn(page, 'Text')).toHaveCount(1);

  await node(page, 'Text: Text').dblclick();
  await field(page).fill('One\nTwo');
  await deselect(page);
  await expect(page.locator('.shape[data-type="text"] svg text')).toHaveText(['One', 'Two']);
});

test('markup and links in a text are only words', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  const words = '<b onclick="alert(1)">x</b> [docs](https://example.com)';
  await write(page, node(page, 'Text: Text'), words);
  await expect(drawn(page, words)).toHaveText(words);
  await expect(page.locator('.shape[data-type="text"] :is(b, a)')).toHaveCount(0);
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
  const before = await box(node(page, 'Text: Text'));
  const label = '# How an order travels through the services of the shop';
  await write(page, node(page, 'Text: Text'), label);
  const after = await box(node(page, `Text: ${label}`));
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.width).toBeGreaterThan(before.width);
  const lines = await drawn(page, label).all();
  expect(lines.length).toBeGreaterThan(1);
  for (const line of lines) {
    const words = await box(line);
    expect(words.x + words.width).toBeLessThanOrEqual(after.x + after.width + 1);
    await expect(line).not.toContainText('…');
  }
});

test('several texts are aligned together', async ({ page }) => {
  await dropShape(page, 'Text', { x: -200, y: 0 });
  await write(page, node(page, 'Text: Text'), 'One');
  await alignIn(bar(page), 'Align left').click();
  await dropShape(page, 'Text', { x: 200, y: 0 });
  await dropShape(page, 'Service', { x: 0, y: 200 });
  await page.keyboard.press(`${MOD}+a`);
  await expect(bar(page)).toHaveCount(0);
  for (const name of ['Align left', 'Align centre', 'Align right']) {
    await expect(alignIn(toolbar(page), name)).toHaveAttribute('aria-pressed', 'false');
  }
  await alignIn(toolbar(page), 'Align right').click();
  for (const label of ['One', 'Text']) {
    await expect(drawn(page, label)).toHaveAttribute('text-anchor', 'end');
  }
});

test('the field is below the buttons and aligned like the text', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  await alignIn(bar(page), 'Align right').click();
  await node(page, 'Text: Text').dblclick();
  await expect(field(page)).toHaveCSS('text-align', 'right');
  const [controls, input] = [await box(bar(page)), await box(field(page))];
  const shape = await box(node(page, 'Text: Text'));
  expect(input.x + input.width / 2).toBeCloseTo(shape.x + shape.width / 2, 0);
  expect(controls.y + controls.height).toBeLessThanOrEqual(input.y);
  const hint = await box(page.getByText('# heading'));
  expect(hint.y).toBeGreaterThanOrEqual(input.y + input.height);
});

test('markdown is kept in copies, after a reload and in every export', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  await alignIn(bar(page), 'Align left').click();
  await write(page, node(page, 'Text: Text'), NOTE);
  await tool(page, 'Duplicate').click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  const headings = page.locator('.shape[data-type="text"] tspan[font-size="32"]');
  await expect(headings).toHaveText(['Cache', 'Cache']);
  await tool(page, 'Export').click();
  for (const [name, start] of [
    ['SVG', '<svg'],
    ['PNG', '\u0089PNG'],
    ['PDF', '%PDF'],
  ] as const) {
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name }).click();
    const file = await readFile(await (await downloading).path(), 'latin1');
    expect(file.startsWith(start)).toBe(true);
    if (name === 'SVG') expect(file.match(/font-size="32" font-weight="700"/g)).toHaveLength(2);
  }
});

test('a text from an earlier version looks as before', async ({ page }) => {
  const size = { x: 0, y: 0, width: 160, height: 40 };
  await openDiagram(page, { nodes: [{ id: 'a', type: 'text', label: '# 2 * 3 * 4', ...size }] });
  const words = page.locator('.shape[data-type="text"] svg text');
  await expect(words).toHaveText('# 2 * 3 * 4');
  await expect(words).toHaveAttribute('font-size', '14');
  await expect(words).toHaveAttribute('text-anchor', 'middle');
});

test('a heading saved by version 7 is still one', async ({ page }) => {
  await dropShape(page, 'Text', { x: 0, y: 0 });
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  // Changes what is stored into what version 7 stored.
  await page.evaluate(async () => {
    const { name = '' } = (await indexedDB.databases())[0] ?? {};
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open(name);
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => reject(opening.error);
    });
    const transaction = database.transaction('contents', 'readwrite');
    const store = transaction.objectStore('contents');
    const reading = store.getAll();
    reading.onsuccess = () => {
      for (const stored of reading.result) {
        stored.schemaVersion = 7;
        for (const text of stored.content.nodes) text.style = 'h2';
        store.put(stored);
      }
    };
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  });
  await page.reload();
  const words = page.locator('.shape[data-type="text"] svg tspan');
  await expect(words).toHaveText('Text');
  await expect(words).toHaveAttribute('font-size', '26');
  await expect(words).toHaveAttribute('font-weight', '700');
});
