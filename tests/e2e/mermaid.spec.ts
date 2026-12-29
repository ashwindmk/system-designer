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

/** The colour of one point of the picture as shown, given as shares of its size. */
const colourAt = (page: Page, point: readonly [number, number]): Promise<string> =>
  block(page)
    .locator('image')
    .evaluate(async (element, [x, y]) => {
      const picture = new Image();
      picture.src = element.getAttribute('href') ?? '';
      await picture.decode();
      const canvas = document.createElement('canvas');
      const { naturalWidth: width, naturalHeight: height } = picture;
      Object.assign(canvas, { width, height });
      const context = canvas.getContext('2d');
      context?.drawImage(picture, 0, 0);
      const pixel = context?.getImageData(x * width, y * height, 1, 1).data ?? [];
      return [...pixel].join();
    }, point);

const card = (page: Page): Locator => block(page).locator('rect');

// Each point is inside a box of the drawing, beside its text.
for (const [kind, text, point] of [
  ['flowchart', 'flowchart LR\n  A[ ]', [0.3, 0.4]],
  ['class', 'classDiagram\n  class A', [0.25, 0.25]],
  ['state', 'stateDiagram-v2\n  A', [0.25, 0.4]],
  ['ER', 'erDiagram\n  A', [0.25, 0.3]],
  ['block', 'block-beta\n  a', [0.25, 0.3]],
  ['requirement', 'requirementDiagram\n  element e {\n  type: x\n  }', [0.12, 0.3]],
  ['sequence', 'sequenceDiagram\n  participant A', [0.35, 0.1]],
] as const) {
  test(`a ${kind} drawing follows the theme of the app`, async ({ page }) => {
    await addBlock(page, text);
    await expect(card(page)).toHaveCount(0);
    expect(await colourAt(page, point)).toBe('255,255,255,255');
    await tool(page, 'Use dark theme').click();
    await expect.poll(() => colourAt(page, point)).toBe('30,41,59,255');
    await expect(card(page)).toHaveCount(0);
  });
}

for (const [name, text] of [
  ['another kind', 'pie\n  "A": 1'],
  ['a style', 'flowchart LR\n  A --> B\n  style A fill:#ff0'],
  ['a class with a named colour', 'flowchart LR\n  A:::k --> B\n  classDef k fill:gold'],
  ['a theme', '%%{init: {"theme": "forest"}}%%\nflowchart LR\n  A --> B'],
  ['a coloured area', 'sequenceDiagram\n  rect rgb(200, 220, 255)\n  A->>B: x\n  end'],
] as const) {
  test(`a drawing with ${name} keeps its colours on a light card`, async ({ page }) => {
    await addBlock(page, text);
    const light = await sourceOf(page);
    await tool(page, 'Use dark theme').click();
    await expect(card(page)).toHaveCount(1);
    expect(await sourceOf(page)).toBe(light);
    if (name === 'a theme') expect(light).toContain('#cde498');
  });
}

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

test('an export made in the dark theme has the light colours', async ({ page }) => {
  await addBlock(page, 'flowchart LR\n  A --> B');
  const light = await block(page).locator('image').getAttribute('href');
  await tool(page, 'Use dark theme').click();
  await expect(block(page).locator('image')).not.toHaveAttribute('href', light ?? '');
  await tool(page, 'Export').click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'SVG' }).click();
  const file = await readFile(await (await downloading).path(), 'utf8');
  expect(file).toContain(light ?? 'no picture');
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
