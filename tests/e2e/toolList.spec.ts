import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { dropShape, MOD, node, shapeButton, tool } from './helpers';

const search = (page: Page): Locator => page.getByRole('searchbox', { name: 'Search tools' });
const list = (page: Page): Locator => page.getByRole('navigation', { name: 'Tools' });

async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html)}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('typing shows only the tools that match, and Escape shows all again', async ({ page }) => {
  await search(page).fill('db');
  await expect(list(page).getByRole('button')).toHaveText(['Database', 'Distributed Database']);
  await expect(list(page).getByRole('region')).toHaveCount(1);
  await shapeButton(page, 'Database').click();
  await expect(node(page, 'Database: Database')).toHaveCount(1);
  await expect(search(page)).toHaveValue('db');
  await search(page).press('Escape');
  await expect(search(page)).toHaveValue('');
  await expect(list(page).getByRole('button')).toHaveCount(24);
});

test('Enter adds the first match, and nothing without one', async ({ page }) => {
  await search(page).press('Enter');
  await search(page).fill('qwerty');
  await search(page).press('Enter');
  await expect(list(page).getByRole('status')).toHaveText('No tools found');
  await expect(page.locator('.shape')).toHaveCount(0);
  await search(page).fill('redis');
  await search(page).press('Enter');
  await expect(node(page, 'Cache: Cache')).toHaveCount(1);
  await expect(page.locator('.shape')).toHaveCount(1);
  await expect(search(page)).toHaveValue('');
});

test('keys act on the words while searching, not on the diagram', async ({ page }) => {
  await dropShape(page, 'Service', { x: 0, y: 0 });
  await search(page).fill('db');
  await search(page).press('Backspace');
  await search(page).press(`${MOD}+z`);
  await expect(node(page, 'Service: Service')).toHaveCount(1);
});

test('the field stays in view while the list scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  await shapeButton(page, 'Mermaid').scrollIntoViewIfNeeded();
  await expect(shapeButton(page, 'Requirements')).not.toBeInViewport();
  await expect(search(page)).toBeInViewport({ ratio: 1 });
});

test('icons fill two columns with their names below, and are remembered', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 789 });
  const hidden = (): Promise<{ below: number; beside: number }> =>
    list(page).evaluate((nav) => ({
      below: nav.scrollHeight - nav.clientHeight,
      beside: nav.scrollWidth - nav.clientWidth,
    }));
  const asList = await hidden();
  await tool(page, 'Show as icons').click();
  await page.reload();
  await expect(tool(page, 'Show as list')).toBeVisible();
  await expect(tool(page, 'Show as icons')).toHaveCount(0);

  // How much fits depends on the letters of the system: wide ones put more names on two lines.
  const asIcons = await hidden();
  expect(asIcons.below).toBeLessThan(asList.below);
  expect(asIcons.beside).toBe(0);
  const lefts = await list(page)
    .getByRole('button')
    .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().left));
  expect(new Set(lefts).size).toBe(2);

  for (const name of ['Distributed Database', 'Mermaid']) {
    const button = shapeButton(page, name);
    await expect(button).toHaveText(name);
    const [icon, words] = await button.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element.lastChild ?? element);
      const picture = element.querySelector('svg') ?? element;
      return [picture.getBoundingClientRect().bottom, range.getBoundingClientRect().top];
    });
    // Firefox measures letters as slightly taller than their line.
    expect(words).toBeGreaterThan((icon ?? Number.POSITIVE_INFINITY) - 1);
  }
  await search(page).fill('proxy');
  await expect(list(page).getByRole('button')).toHaveText(['Proxy', 'Reverse Proxy']);
  await dropShape(page, 'Proxy', { x: 0, y: 0 });
  await expect(node(page, 'Proxy: Proxy')).toHaveCount(1);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`both views are accessible in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await tool(page, 'Show as icons').click();
    await expectAccessible(page);
    await tool(page, 'Show as list').click();
    await search(page).fill('qwerty');
    await expectAccessible(page);
  });
}
