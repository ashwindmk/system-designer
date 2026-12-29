import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { connect, deselect, dropShape, node, rename, shapeButton, tool } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(shapeButton(page, 'Service')).toBeVisible();
});

test('export is disabled while the diagram is empty', async ({ page }) => {
  await expect(tool(page, 'Export')).toBeDisabled();
  await shapeButton(page, 'Service').click();
  await expect(tool(page, 'Export')).toBeEnabled();
});

async function exportAs(page: Page, button: string): Promise<{ name: string; data: Buffer }> {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).click();
  const download = await downloading;
  return { name: download.suggestedFilename(), data: await readFile(await download.path()) };
}

test('PNG, SVG and PDF contain the whole diagram in light colours', async ({ page }) => {
  await tool(page, 'Use dark theme').click();
  await dropShape(page, 'Boundary', { x: -150, y: 0 });
  await dropShape(page, 'Service', { x: -150, y: 0 });
  await dropShape(page, 'Database', { x: 250, y: 0 });
  await deselect(page);
  await rename(page, node(page, 'Service: Service'), '支付 & <Orders>');
  await connect(page, node(page, 'Service: 支付 & <Orders>'), node(page, 'Database: Database'));
  // Zoomed in and scrolled away, so most of the diagram is off screen.
  await page.getByRole('button', { name: 'Zoom In' }).click();
  await page.mouse.wheel(600, 0);
  await tool(page, 'Export').click();

  const svg = await exportAs(page, 'SVG image');
  expect(svg.name).toBe('Untitled.svg');
  const text = svg.data.toString();
  expect(text).toContain('支付');
  expect(text).toContain('&lt;Orders');
  expect(text).toContain('Database');
  expect(text).not.toContain('Add text');

  const png = await exportAs(page, 'PNG image');
  expect(png.name).toBe('Untitled.png');
  const image = await page.evaluate(
    async (source) => {
      const element = new Image();
      element.src = source;
      await element.decode();
      const canvas = document.createElement('canvas');
      canvas.width = element.width;
      canvas.height = element.height;
      const context = canvas.getContext('2d');
      context?.drawImage(element, 0, 0);
      const { data } = context?.getImageData(0, 0, canvas.width, canvas.height) ?? { data: [] };
      const colours = new Set<string>();
      for (let i = 0; i < data.length; i += 4)
        colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
      return {
        width: canvas.width,
        height: canvas.height,
        corner: [...data.slice(0, 4)],
        colours: colours.size,
      };
    },
    `data:image/png;base64,${png.data.toString('base64')}`,
  );
  const [, width = 0, height = 0] = /width="(\d+)" height="(\d+)"/.exec(text)?.map(Number) ?? [];
  expect(image).toMatchObject({ width: width * 2, height: height * 2 });
  expect(image.corner).toEqual([255, 255, 255, 255]);
  expect(image.colours).toBeGreaterThan(10);

  const pdf = await exportAs(page, 'PDF');
  expect(pdf.name).toBe('Untitled.pdf');
  const source = pdf.data.toString('latin1');
  expect(source.startsWith('%PDF-')).toBe(true);
  expect(source.match(/\/Type \/Page\b(?!s)/g)).toHaveLength(1);
  const [, pageWidth = 0, pageHeight = 0] =
    /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(source)?.map(Number) ?? [];
  expect(pageWidth).toBeCloseTo(width * 0.75, 0);
  expect(pageHeight).toBeCloseTo(height * 0.75, 0);
});

test('code is exported in the light colours, also from the dark theme', async ({ page }) => {
  await tool(page, 'Use dark theme').click();
  await dropShape(page, 'Format', { x: 0, y: 0 });
  const key = node(page, 'Format: Payload').getByText('"id"');
  const shown = await key.getAttribute('fill');
  await tool(page, 'Use light theme').click();
  await expect(key).not.toHaveAttribute('fill', shown ?? '');
  const light = await key.getAttribute('fill');
  await tool(page, 'Use dark theme').click();
  await tool(page, 'Export').click();
  const text = (await exportAs(page, 'SVG image')).data.toString();
  expect(text).toContain(`<tspan fill="${light}">&quot;id&quot;</tspan>`);
  expect(text).not.toContain(`fill="${shown}"`);
});
