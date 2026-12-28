import { expect, test } from '@playwright/test';
import { centre } from './helpers';

const COLUMNS = 20;
const NODES = 200;
const ARROWS = 300;
const MIN_FPS = 50;

/** A backup file with nodes in a grid, joined to their right and lower neighbours. */
function largeDiagram(): string {
  const nodes = Array.from({ length: NODES }, (_, index) => ({
    id: `n${index}`,
    type: 'service',
    label: `Service ${index}`,
    x: (index % COLUMNS) * 240,
    y: Math.floor(index / COLUMNS) * 180,
    width: 160,
    height: 80,
    boundaryId: null,
  }));
  const pairs = nodes.flatMap((_, index) => [
    ...((index + 1) % COLUMNS === 0 ? [] : [[index, index + 1]]),
    ...(index + COLUMNS < NODES ? [[index, index + COLUMNS]] : []),
  ]);
  const arrows = pairs.slice(0, ARROWS).map(([source, target]) => ({
    id: `a${source}-${target}`,
    source: `n${source}`,
    target: `n${target}`,
    label: '',
    line: 'solid',
    direction: 'oneWay',
  }));
  const content = { nodes, arrows };
  return JSON.stringify({ app: 'system-designer', schemaVersion: 1, name: 'Large', content });
}

test(`dragging among ${NODES} nodes and ${ARROWS} arrows stays smooth`, async ({ page }) => {
  await page.goto('/');
  await page.getByTitle('All diagrams').click();
  await page.getByLabel('Backup file').setInputFiles({
    name: 'large.json',
    mimeType: 'application/json',
    buffer: Buffer.from(largeDiagram()),
  });
  await expect(page.locator('.react-flow__edge')).toHaveCount(ARROWS);
  await expect(page.locator('.react-flow__node')).toHaveCount(NODES);

  const { x, y } = await centre(page.getByRole('group', { name: 'Service: Service 90' }));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 5, y + 5);
  const counting = page.evaluate(
    (duration) =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        let frames = 0;
        const tick = (now: number): void => {
          frames++;
          if (now - start < duration) requestAnimationFrame(tick);
          else resolve((frames * 1000) / (now - start));
        };
        requestAnimationFrame(tick);
      }),
    3000,
  );
  let isDone = false;
  void counting.finally(() => {
    isDone = true;
  });
  for (let i = 0; !isDone; i++) {
    await page.mouse.move(x + 80 * Math.sin(i / 15), y + 60 * Math.cos(i / 15));
  }
  await page.mouse.up();
  expect(await counting).toBeGreaterThanOrEqual(MIN_FPS);
});
