import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { box, dragMouse, dropShape, node, openDiagram, rename, tool } from './helpers';
import { JPEG, PNG, turnedJpeg, WEBP } from './pictures';

const dialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Add an image' });
const image = (page: Page): Locator => page.locator('.shape[data-type=image]');
const svg = (attributes: string, body = ''): Buffer =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><rect width="50%" height="100%" fill="#f00"/><rect x="50%" width="50%" height="100%" fill="#00f"/>${body}</svg>`,
  );

async function choose(page: Page, mimeType: string, buffer: Buffer): Promise<void> {
  await dialog(page).getByLabel('Image file').setInputFiles({ name: 'file', mimeType, buffer });
}

async function addImage(page: Page, mimeType: string, buffer: Buffer): Promise<void> {
  await dropShape(page, 'Image', { x: 0, y: 0 });
  await choose(page, mimeType, buffer);
  await expect(dialog(page)).toHaveCount(0);
  await expect(image(page)).toHaveCount(1);
}

/** What was stored: its address, size, and the red, green and blue of points given as shares. */
const stored = (page: Page, points: readonly (readonly [number, number])[]) =>
  image(page)
    .locator('image')
    .evaluate(async (element, points) => {
      const source = element.getAttribute('href') ?? '';
      const picture = new Image();
      picture.src = source;
      await picture.decode();
      const canvas = document.createElement('canvas');
      const { naturalWidth: width, naturalHeight: height } = picture;
      Object.assign(canvas, { width, height });
      const context = canvas.getContext('2d');
      context?.drawImage(picture, 0, 0);
      const colours = points.map(([x, y]) => {
        const pixel = context?.getImageData(Math.floor(x * width), Math.floor(y * height), 1, 1);
        const [red = 0, green = 0, blue = 0] = pixel?.data ?? [];
        if (red > 200 && green < 60 && blue < 60) return 'red';
        return blue > 200 && red < 60 && green < 60 ? 'blue' : `${red},${green},${blue}`;
      });
      return { source, width, height, colours };
    }, points);

const SIDES = [
  [0.2, 0.5],
  [0.8, 0.5],
] as const;

test.beforeEach(({ page }) => page.goto('/'));

for (const [name, type, buffer, width, height] of [
  ['PNG', 'image/png', PNG, 80, 40],
  ['JPG', 'image/jpeg', JPEG, 80, 40],
  ['WebP', 'image/webp', WEBP, 80, 40],
  ['SVG with a viewBox only', 'image/svg+xml', svg('viewBox="0 0 40 20"'), 1000, 500],
  ['SVG with a size only', 'image/svg+xml', svg('width="4cm" height="20mm"'), 1000, 500],
  ['SVG without any size', 'image/svg+xml', svg(''), 1000, 500],
  [
    'SVG with a size for a page',
    'image/svg+xml',
    svg('viewBox="0 0 40 20" width="100%" style="max-width: 40px; height: 10px"'),
    1000,
    500,
  ],
  [
    'SVG with HTML in it',
    'image/svg+xml',
    svg(
      'viewBox="0 0 40 20"',
      '<foreignObject width="40" height="4"><p xmlns="http://www.w3.org/1999/xhtml">Hi</p></foreignObject>',
    ),
    1000,
    500,
  ],
] as const) {
  test(`a ${name} is placed with its proportions`, async ({ page }) => {
    await addImage(page, type, buffer);
    const picture = await stored(page, SIDES);
    expect(picture).toMatchObject({ width, height, colours: ['red', 'blue'] });
    expect(picture.source).toMatch(/^data:image\/png;base64,/);
    const shape = await box(image(page));
    expect(shape.width / shape.height).toBeCloseTo(2, 1);
    await expect(tool(page, 'Undo')).toBeEnabled();
  });
}

test('a photo is turned upright, and its details are left behind', async ({ page }) => {
  const photo = turnedJpeg('taken at 12.97 N');
  await addImage(page, 'image/jpeg', photo);
  const picture = await stored(page, [
    [0.5, 0.2],
    [0.5, 0.8],
  ]);
  expect(picture).toMatchObject({ width: 40, height: 80, colours: ['red', 'blue'] });
  const bytes = Buffer.from(picture.source.split(',')[1] ?? '', 'base64').toString('latin1');
  expect(photo.toString('latin1')).toContain('taken at');
  expect(bytes).not.toContain('taken at');
  expect(bytes).not.toContain('Exif');
});

test('nothing in an SVG runs or is loaded', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('example')) requests.push(request.url());
  });
  await page.evaluate(() => {
    document.title = 'untouched';
  });
  const harm =
    '<script>parent.document.title = "run"</script><image href="https://example.com/a.png" width="9" height="9"/>';
  const attributes = 'viewBox="0 0 40 20" onload="parent.document.title = \'run\'"';
  await addImage(page, 'image/svg+xml', svg(attributes, harm));
  expect(await page.title()).not.toBe('run');
  expect(requests).toEqual([]);
});

test('a large picture is stored in at most about 1 MB', async ({ page }) => {
  // Noise is the hardest to store.
  const noise = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: 2400, height: 1200 });
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    const pixels = context.createImageData(canvas.width, canvas.height);
    let seed = 1;
    for (let i = 0; i < pixels.data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      pixels.data[i] = i % 4 === 3 ? 255 : seed % 256;
    }
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.95).split(',')[1] ?? '';
  });
  await addImage(page, 'image/jpeg', Buffer.from(noise, 'base64'));
  const { source, width, height } = await stored(page, []);
  expect(source).toMatch(/^data:image\/jpeg;base64,/);
  expect(source.length).toBeLessThan(1_450_000);
  expect(width).toBeLessThanOrEqual(2000);
  expect(width / height).toBeCloseTo(2, 1);
});

test('refused files are explained, and closing adds nothing', async ({ page }) => {
  await dropShape(page, 'Image', { x: 0, y: 0 });
  const alert = dialog(page).getByRole('alert');
  await choose(page, 'image/gif', Buffer.from('GIF89a'));
  await expect(alert).toContainText('not supported');
  await choose(page, 'image/png', PNG.subarray(0, 30));
  await expect(alert).toContainText('damaged');
  await choose(page, 'image/svg+xml', Buffer.from('<html/>'));
  await expect(alert).toContainText('damaged');
  await choose(page, 'image/png', Buffer.alloc(10 * 1024 * 1024 + 1));
  await expect(alert).toContainText('over 10 MB');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(image(page)).toHaveCount(0);
  await expect(tool(page, 'Undo')).toBeDisabled();
});

test('keeps its proportions when resized, and can have a label', async ({ page }) => {
  await openDiagram(page, {
    nodes: [
      {
        id: 'a',
        type: 'image',
        label: '',
        source: `data:image/png;base64,${PNG.toString('base64')}`,
        ...{ x: 0, y: 0, width: 200, height: 100 },
      },
    ],
  });
  await image(page).click();
  const { x, y, width, height } = await box(image(page));
  const corner = { x: x + width, y: y + height };
  await dragMouse(page, corner, { x: corner.x + 100, y: corner.y + 10 });
  await expect.poll(async () => (await box(image(page))).width).toBeGreaterThan(width + 20);
  const resized = await box(image(page));
  expect(resized.width / resized.height).toBeCloseTo(2, 1);
  await rename(page, image(page), 'Login page');
  await expect(node(page, 'Image: Login page')).toContainText('Login page');
  await tool(page, 'Undo').click();
  await tool(page, 'Undo').click();
  expect((await box(image(page))).width).toBeCloseTo(width, 0);
});

test('is still there after a reload and in every export', async ({ page }) => {
  await addImage(page, 'image/png', PNG);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(image(page)).toHaveCount(1);

  const exported = async (format: string): Promise<Buffer> => {
    await tool(page, 'Export').click();
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: format }).click();
    return readFile(await (await downloading).path());
  };
  expect((await exported('SVG')).toString()).toContain(PNG_PREFIX);
  await page.keyboard.press('Escape');
  const png = (await exported('PNG')).toString('base64');
  const colours = await page.evaluate(async (data) => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${data}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: picture.width, height: picture.height });
    const context = canvas.getContext('2d');
    context?.drawImage(picture, 0, 0);
    // Two pixels per unit, with the 80 x 40 picture in the middle.
    const [x, y] = [picture.width / 2, picture.height / 2];
    return [x - 40, x + 40].map((at) =>
      [...(context?.getImageData(at, y, 1, 1).data ?? [])]
        .slice(0, 3)
        .map((c) => (c > 128 ? 1 : 0)),
    );
  }, png);
  expect(colours).toEqual([
    [1, 0, 0],
    [0, 0, 1],
  ]);
});

const PNG_PREFIX = 'data:image/png;base64,';
