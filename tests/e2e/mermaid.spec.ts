import { readFile } from 'node:fs/promises';
import { crc32 } from 'node:zlib';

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

for (const format of ['PNG', 'PDF']) {
  test(`is in a ${format} export although the browser has not shown it before`, async ({
    page,
  }) => {
    // Showing the block would load its picture, and hide that the export has to do so.
    await page.evaluate(() => {
      const { setAttribute } = SVGImageElement.prototype;
      SVGImageElement.prototype.setAttribute = function (name, value) {
        if (name !== 'href') setAttribute.call(this, name, value);
      };
    });
    // Large, because a small picture may load in time by chance.
    const lines = '<path d="M0 0L9 9"/>'.repeat(3000);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#f00"/>${lines}</svg>`;
    const source = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const size = { x: 0, y: 0, width: 100, height: 100 };
    await openDiagram(page, {
      nodes: [{ id: 'a', type: 'mermaid', label: '', text: 'pie', source, ...size }],
    });
    await tool(page, 'Export').click();
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: format }).click();
    const file = await readFile(await (await downloading).path());
    expect(await redShare(page, format === 'PNG' ? file : pngInPdf(file))).toBeGreaterThan(0.4);
  });
}

/** The share of red pixels in a PNG. */
const redShare = (page: Page, png: Buffer): Promise<number> =>
  page.evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: picture.width, height: picture.height });
    const context = canvas.getContext('2d');
    context?.drawImage(picture, 0, 0);
    const pixels = context?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
    let red = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if ((pixels[i] ?? 0) > 200 && (pixels[i + 1] ?? 255) < 60) red++;
    }
    return red / (pixels.length / 4);
  }, png.toString('base64'));

/** The one picture in an exported PDF, which holds the rows of a PNG without the rest of its file. */
function pngInPdf(pdf: Buffer): Buffer {
  const text = pdf.toString('latin1');
  const picture = text.indexOf('/Subtype /Image');
  const numberAfter = (name: string): number =>
    Number(text.slice(text.indexOf(name, picture) + name.length).match(/\d+/)?.[0]);
  const start = text.indexOf('stream\n', picture) + 'stream\n'.length;
  const rows = pdf.subarray(start, start + numberAfter('/Length'));

  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [length, check] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(data.length);
    check.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, check]);
  };
  const header = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
  header.writeUInt32BE(numberAfter('/Width'), 0);
  header.writeUInt32BE(numberAfter('/Height'), 4);
  const signature = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');
  const end = chunk('IEND', Buffer.alloc(0));
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', rows), end]);
}
