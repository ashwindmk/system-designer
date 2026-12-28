import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { dropShape, node, rename, shapeButton, tool } from './helpers';

const saved = (page: Page): Locator => page.getByText('Saved', { exact: true });

const openList = async (page: Page): Promise<Locator> => {
  await page.getByTitle('All diagrams').click();
  const dialog = page.getByRole('dialog', { name: 'Diagrams' });
  await expect(dialog).toBeVisible();
  return dialog;
};

const closeList = (page: Page): Promise<void> =>
  page.getByRole('button', { name: 'Close' }).click();

async function addNamedShape(page: Page, label: string): Promise<void> {
  await dropShape(page, 'Service', { x: 0, y: 0 });
  await rename(page, node(page, 'Service: Service'), label);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(shapeButton(page, 'Service')).toBeVisible();
});

test('reloading restores the diagram', async ({ page }) => {
  await addNamedShape(page, 'Orders');
  await expect(saved(page)).toBeVisible();
  await page.reload();
  await expect(node(page, 'Service: Orders')).toBeVisible();
});

test('a diagram from a newer version of the app asks for a reload', async ({ page }) => {
  await addNamedShape(page, 'Orders');
  await expect(saved(page)).toBeVisible();
  const setVersion = (version: number): Promise<void> =>
    page.evaluate(
      (schemaVersion) =>
        new Promise<void>((resolve, reject) => {
          const opening = indexedDB.open('system-designer');
          opening.onerror = () => reject(opening.error);
          opening.onsuccess = () => {
            const transaction = opening.result.transaction('contents', 'readwrite');
            const store = transaction.objectStore('contents');
            const reading = store.getAll();
            reading.onsuccess = () => {
              for (const stored of reading.result) store.put({ ...stored, schemaVersion });
            };
            transaction.oncomplete = () => {
              opening.result.close();
              resolve();
            };
          };
        }),
      version,
    );
  await setVersion(99);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('newer version of the app');
  await expect(node(page, 'Service: Orders')).toHaveCount(0);
  await setVersion(3);
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(node(page, 'Service: Orders')).toBeVisible();
});

test('diagrams can be created, renamed, switched and deleted', async ({ page }) => {
  await addNamedShape(page, 'Orders');
  let list = await openList(page);
  await list.getByRole('button', { name: 'Rename Untitled' }).click();
  await list.getByRole('textbox', { name: 'Diagram name' }).fill('Checkout');
  await page.keyboard.press('Enter');
  await expect(list.getByRole('button', { name: /^Checkout/ })).toBeVisible();

  await list.getByRole('button', { name: 'New diagram' }).click();
  await expect(list).toHaveCount(0);
  await expect(page).toHaveTitle('Untitled – System Designer');
  await expect(node(page, 'Service: Orders')).toHaveCount(0);

  list = await openList(page);
  await list.getByRole('button', { name: /^Checkout/ }).click();
  await expect(node(page, 'Service: Orders')).toBeVisible();

  list = await openList(page);
  await list.getByRole('button', { name: 'Delete Checkout' }).click();
  await list.getByRole('button', { name: 'Cancel' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await list.getByRole('button', { name: 'Delete Checkout' }).click();
  await list.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await closeList(page);
  await expect(page).toHaveTitle('Untitled – System Designer');
});

test('blocked storage shows a lasting warning and still gives a backup', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await page.reload();
  const warning = page.getByRole('alert');
  await expect(warning).toContainText('blocking storage');
  await addNamedShape(page, 'Orders');
  await expect(warning).toContainText('blocking storage');
  await expect(node(page, 'Service: Orders')).toBeVisible();
  const downloading = page.waitForEvent('download');
  await warning.getByRole('button', { name: 'Save backup file' }).click();
  const file = await (await downloading).path();
  expect(await readFile(file, 'utf8')).toContain('"Orders"');
});

test.describe('two tabs', () => {
  test('a tab with its own edits warns instead of overwriting', async ({ page, context }) => {
    const other = await context.newPage();
    await other.goto('/');
    await addNamedShape(other, 'Theirs');
    await expect(saved(other)).toBeVisible();
    // Without edits of its own, this tab simply follows.
    await expect(node(page, 'Service: Theirs')).toBeVisible();

    await rename(page, node(page, 'Service: Theirs'), 'Mine');
    await expect(node(other, 'Service: Theirs')).toBeVisible();
    await expect(other.getByRole('alert')).toContainText('changed in another tab');

    await other.getByRole('button', { name: 'Keep mine as a copy' }).click();
    await expect(other).toHaveTitle('Untitled (copy) – System Designer');
    await other.reload();
    await expect(node(other, 'Service: Theirs')).toBeVisible();
    await page.reload();
    await expect(page.locator('.react-flow__node')).toHaveCount(1);
  });
});

test('a backup file opens as an additional, identical diagram', async ({ page }) => {
  await addNamedShape(page, 'Orders');
  await tool(page, 'Export').click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Backup file' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('Untitled.json');
  const path = await download.path();
  await page.getByRole('button', { name: 'Close' }).click();

  let list = await openList(page);
  await list.getByLabel('Backup file').setInputFiles(path);
  await expect(list).toHaveCount(0);
  await expect(node(page, 'Service: Orders')).toBeVisible();
  list = await openList(page);
  await expect(list.getByRole('listitem')).toHaveCount(2);
});

test('a bad file shows an error and changes nothing', async ({ page }) => {
  const list = await openList(page);
  const input = list.getByLabel('Backup file');
  const choose = (text: string): Promise<void> =>
    input.setInputFiles({
      name: 'x.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
  await choose('not json');
  await expect(list.getByRole('alert')).toContainText('not a System Designer backup');
  await choose('{"app":"system-designer","schemaVersion":99}');
  await expect(list.getByRole('alert')).toContainText('newer version');
  await expect(list.getByRole('listitem')).toHaveCount(1);
});
