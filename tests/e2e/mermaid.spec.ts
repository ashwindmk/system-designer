import { expect, type Locator, type Page, test } from '@playwright/test';
import {
  box,
  connect,
  dragMouse,
  dropShape,
  MOD,
  node,
  openDiagram,
  shapeButton,
  tool,
} from './helpers';

const dialog = (page: Page): Locator => page.getByRole('dialog', { name: /Mermaid/ });
const textField = (page: Page): Locator => dialog(page).getByLabel('Mermaid text');
const preview = (page: Page): Locator => dialog(page).getByAltText('Preview');
const save = (page: Page): Locator => dialog(page).getByRole('button', { name: 'Save' });
const block = (page: Page): Locator => page.locator('.shape[data-type=mermaid]');
const sourceOf = async (page: Page): Promise<string> =>
  decodeURIComponent((await block(page).locator('image').getAttribute('href')) ?? '');

async function addBlock(page: Page, text: string): Promise<void> {
  await dropShape(page, 'Mermaid', { x: 0, y: 0 });
  await textField(page).fill(text);
  await save(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(block(page)).toHaveCount(1);
}

test.beforeEach(({ page }) => page.goto('/'));

test('an example is offered, and cancelling adds nothing', async ({ page }) => {
  await dropShape(page, 'Mermaid', { x: 0, y: 0 });
  await expect(preview(page)).toBeVisible();
  await expect(save(page)).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(block(page)).toHaveCount(0);
  await expect(tool(page, 'Undo')).toBeDisabled();
});

test('is added, edited and undone with the keyboard alone', async ({ page }) => {
  await shapeButton(page, 'Mermaid').press('Enter');
  await expect(textField(page)).toBeFocused();
  await page.keyboard.press(`${MOD}+a`);
  await page.keyboard.type('flowchart LR\nLogin --> Home');
  await expect(save(page)).toBeEnabled();
  await page.keyboard.press(`${MOD}+Enter`);
  await expect(block(page)).toHaveCount(1);
  expect(await sourceOf(page)).toContain('Login');
  const before = await box(block(page));

  await tool(page, 'Edit contents').press('Enter');
  await expect(textField(page)).toHaveValue('flowchart LR\nLogin --> Home');
  await dialog(page).getByLabel('Title').fill('Start');
  await textField(page).fill('flowchart TD\nLogin --> Checkout');
  await expect(save(page)).toBeEnabled();
  await page.keyboard.press(`${MOD}+Enter`);
  await expect(node(page, 'Mermaid: Start')).toContainText('Start');
  expect(await sourceOf(page)).toContain('Checkout');
  const after = await box(block(page));
  expect(after.width).toBeCloseTo(before.width, 0);
  expect(after.height).toBeGreaterThan(before.height * 2);

  await tool(page, 'Undo').click();
  expect(await sourceOf(page)).toContain('Home');
  await tool(page, 'Undo').click();
  await expect(block(page)).toHaveCount(0);
});

test('a mistake is explained, keeps the last picture and cannot be saved', async ({ page }) => {
  await dropShape(page, 'Mermaid', { x: 0, y: 0 });
  await textField(page).fill('flowchart LR\n  Good --> Text');
  await expect(preview(page)).toHaveAttribute('src', /Good/);
  await textField(page).fill('flowchart LR\n  Good -->');
  await expect(dialog(page).getByRole('status')).toContainText('line 2');
  await expect(preview(page)).toHaveAttribute('src', /Good/);
  await expect(save(page)).toBeDisabled();
  await page.keyboard.press(`${MOD}+Enter`);
  await expect(dialog(page)).toBeVisible();
  await textField(page).fill('');
  await expect(dialog(page).getByRole('status')).toContainText('Start with a kind of diagram');
  await textField(page).fill('flowchart LR\n  Fixed --> Text');
  await expect(save(page)).toBeEnabled();
  await expect(dialog(page).getByRole('status')).toBeEmpty();
});

test('keeps its proportions when resized, and takes arrows', async ({ page }) => {
  await dropShape(page, 'Service', { x: -400, y: -250 });
  await addBlock(page, 'flowchart LR\n  A --> B');
  const { x, y, width, height } = await box(block(page));
  const corner = { x: x + width, y: y + height };
  await dragMouse(page, corner, { x: corner.x + 100, y: corner.y + 5 });
  await expect.poll(async () => (await box(block(page))).width).toBeGreaterThan(width + 20);
  const resized = await box(block(page));
  expect(resized.width / resized.height).toBeCloseTo(width / height, 1);
  await connect(page, node(page, 'Service: Service'), block(page));
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
});

test('Mermaid is loaded only for the dialog, and saved blocks need none', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.reload();
  await expect(shapeButton(page, 'Mermaid')).toBeVisible();
  const atStart = scripts.length;
  await addBlock(page, 'flowchart LR\n  A --> B');
  expect(scripts.length).toBeGreaterThan(atStart);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  scripts.length = 0;
  await page.reload();
  await expect(block(page)).toHaveCount(1);
  expect(scripts).toHaveLength(atStart);
});

test('says when Mermaid cannot be loaded, and can try again', async ({ page }) => {
  await expect(shapeButton(page, 'Mermaid')).toBeVisible();
  await page.route('**/*.js', (route) => route.abort());
  await dropShape(page, 'Mermaid', { x: 0, y: 0 });
  await expect(dialog(page).getByRole('status')).toContainText('could not be loaded');
  await expect(save(page)).toBeDisabled();
  await page.unroute('**/*.js');
  await dialog(page).getByRole('button', { name: 'Try again' }).click();
  await expect(preview(page)).toBeVisible();
  await expect(save(page)).toBeEnabled();
});

test.describe('hostile content', () => {
  let outside: string[];

  test.beforeEach(async ({ page }) => {
    outside = [];
    page.on('request', (request) => {
      if (request.url().includes('example')) outside.push(request.url());
    });
    await page.evaluate(() => Object.assign(window, { harmed: false }));
  });

  test.afterEach(async ({ page }) => {
    expect(await page.evaluate(() => 'harmed' in window && window.harmed)).toBe(false);
    expect(outside).toEqual([]);
  });

  for (const [name, text] of [
    ['HTML in a label', 'flowchart LR\n A["<img src=x onerror=parent.harmed=true>"] --> B'],
    [
      'looser settings',
      '%%{init: {"securityLevel": "loose", "htmlLabels": true, "imageLabels": true}}%%\nflowchart LR\n A["<img src=https://example.com/a.png onerror=parent.harmed=true>"] --> B\n click A "javascript:parent.harmed=true"',
    ],
    ['an outside picture', 'flowchart LR\n A@{ img: "https://example.com/a.png", w: 60, h: 60 }'],
    [
      'outside styles',
      '%%{init: {"themeCSS": "@import url(https://example.com/a.css); * { background: url(https://example.com/b.png) }"}}%%\nflowchart LR\n A --> B',
    ],
  ] as const) {
    test(`${name} in the text does no harm`, async ({ page }) => {
      await addBlock(page, text);
      const source = await sourceOf(page);
      expect(source).not.toMatch(/<script|<foreignObject|javascript:|\son\w+=(?!parent)/i);
      await block(page).click();
    });
  }

  test('a changed backup file does no harm', async ({ page }) => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" onload="parent.harmed=true"><script>parent.harmed=true</script><image href="https://example.com/a.png" width="9" height="9"/><rect width="40" height="20"/></svg>';
    await openDiagram(page, {
      nodes: [
        {
          id: 'a',
          type: 'mermaid',
          label: '',
          text: 'pie',
          source: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
          ...{ x: 0, y: 0, width: 200, height: 100 },
        },
      ],
    });
    await expect(block(page)).toBeVisible();
    await block(page).click();
  });
});
