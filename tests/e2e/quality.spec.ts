import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { arrows, connect, deselect, dropShape, node, shapeButton, tool } from './helpers';

const theme = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.documentElement.dataset.theme);

async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html)}`)).toEqual([]);
}

test.describe('theme', () => {
  test('follows the system until toggled, then is remembered', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(tool(page, 'Use light theme')).toBeVisible();
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => theme(page)).toBe('light');
    await tool(page, 'Use dark theme').click();
    await page.reload();
    await expect(tool(page, 'Use light theme')).toBeVisible();
    expect(await theme(page)).toBe('dark');
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`accessibility checks pass in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await dropShape(page, 'Boundary', { x: -200, y: 0 });
    await expectAccessible(page);
    await dropShape(page, 'Service', { x: -200, y: 0 });
    await dropShape(page, 'Database', { x: 200, y: 0 });
    await deselect(page);
    await connect(page, node(page, 'Service: Service'), node(page, 'Database: Database'));
    await expect(tool(page, 'Two-way')).toBeVisible();
    await expectAccessible(page);
    await dropShape(page, 'Text', { x: 0, y: 250 });
    await expect(page.getByRole('group', { name: 'Change text' })).toBeVisible();
    await expectAccessible(page);
    await dropShape(page, 'Icon', { x: 0, y: 200 });
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await dropShape(page, 'Image', { x: 0, y: 0 });
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await dropShape(page, 'Mermaid', { x: 0, y: 0 });
    await expect(page.getByAltText('Preview')).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await dropShape(page, 'Table', { x: 150, y: 200 });
    await tool(page, 'Edit contents').click();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await dropShape(page, 'Requirements', { x: 250, y: -200 });
    await tool(page, 'Edit contents').click();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await dropShape(page, 'Format', { x: -200, y: 230 });
    await tool(page, 'Edit contents').click();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await tool(page, 'Export').click();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await page.getByTitle('All diagrams').click();
    await expect(page.getByRole('listitem')).toHaveCount(1);
    await expectAccessible(page);
  });

  test(`a text can be edited accessibly in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await dropShape(page, 'Text', { x: 0, y: 0 });
    await node(page, 'Text: Text').dblclick();
    await expect(page.getByRole('textbox', { name: 'Label' })).toBeVisible();
    await expectAccessible(page);
  });
}

test('toolbar, shapes and dialogs work with the keyboard alone', async ({ page, browserName }) => {
  await page.goto('/');
  await expect(shapeButton(page, 'Service')).toBeVisible();
  // Safari moves between buttons with Option+Tab unless the user changes a setting.
  const next = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  const back = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';
  const tabTo = async (name: string, key = next): Promise<void> => {
    const target = page.getByRole('button', { name, exact: true });
    for (let i = 0; i < 40; i++) {
      if (await target.evaluate((element) => element === document.activeElement)) return;
      await page.keyboard.press(key);
    }
    throw new Error(`Could not reach ${name}`);
  };

  await tabTo('Service');
  await page.keyboard.press('Enter');
  await expect(node(page, 'Service: Service')).toBeVisible();
  // Backwards: past the end of any page, Firefox goes on from its last text field, not the top.
  await tabTo('Duplicate', back);
  await page.keyboard.press('Enter');
  await expect(page.locator('.react-flow__node')).toHaveCount(2);
  await tabTo('Export');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Export' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(tool(page, 'Export')).toBeFocused();
});

test('nothing leaves the browser and nothing is logged as an error', async ({ page, baseURL }) => {
  const outside: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    const address = request.url();
    if (!address.startsWith(baseURL ?? '') && !/^(blob|data):/.test(address)) outside.push(address);
  });
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/');
  await dropShape(page, 'Service', { x: -200, y: 0 });
  await dropShape(page, 'Database', { x: 200, y: 0 });
  await deselect(page);
  await connect(page, node(page, 'Service: Service'), node(page, 'Database: Database'));
  await expect(arrows(page)).toHaveCount(1);
  await tool(page, 'Export').click();
  for (const name of ['PNG image', 'SVG image', 'PDF']) {
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name }).click();
    await downloading;
  }
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);

  const blocked = await page.evaluate(() =>
    fetch('/').then(
      () => false,
      () => true,
    ),
  );
  expect(blocked).toBe(true);
});

test('the version stays in view below the shapes', async ({ page }) => {
  const { version } = JSON.parse(await readFile('package.json', 'utf8'));
  const [year, month, day] = version.split('.');
  const release = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('.');
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('/');
  const line = page.getByRole('contentinfo');
  await expect(line).toHaveText(`${release} · © 2026 Ashwin Dinesh`);
  await expect(line).toBeInViewport({ ratio: 1 });
  await shapeButton(page, 'Image').focus();
  await expect(shapeButton(page, 'Image')).toBeInViewport({ ratio: 1 });
  await expect(line).toBeInViewport({ ratio: 1 });
});

test('the app has icons that load', async ({ page }) => {
  await page.goto('/');
  for (const rel of ['icon', 'apple-touch-icon']) {
    const width = await page.locator(`link[rel="${rel}"]`).evaluate(async (link) => {
      if (!(link instanceof HTMLLinkElement)) throw new Error('Not a link');
      const image = new Image();
      image.src = link.href;
      await image.decode();
      return image.width;
    });
    expect(width).toBeGreaterThan(0);
  }
});

test('the licences of bundled libraries are published with the app', async ({ request }) => {
  const response = await request.get('/licenses.txt');
  const text = await response.text();
  for (const library of ['react', '@xyflow/react', 'lucide-react', 'jspdf', 'idb']) {
    expect(text).toContain(`## ${library} - `);
  }
  expect(text).toContain('Permission is hereby granted');
});
