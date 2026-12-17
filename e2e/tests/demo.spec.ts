import { expect, test } from '@playwright/test';
import {
  expectAccessible,
  expectNoHorizontalScroll,
  startDemo
} from './helpers';

test.describe('demo account', () => {
  test.beforeEach(async ({ page }) => startDemo(page));

  test('dashboard shows the analytics, paycheck and Prop 22 cards', async ({
    page
  }) => {
    for (const heading of [
      'Profit by week',
      'Tax reserve',
      'True hourly pay by app',
      'Income stability',
      'Steady paycheck',
      'California pay floor (Prop 22)'
    ]) {
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }
    await expect(
      page.getByRole('region', { name: 'Steady paycheck' })
    ).toContainText(/\$[\d,]+\.\d\d a week/);
  });

  test('taxes page lists the federal and California payments', async ({
    page
  }) => {
    await page.getByRole('link', { name: 'Taxes' }).click();
    await expect(
      page.getByRole('region', { name: 'Tax summary' })
    ).toBeVisible();
    await expect(page.getByText(/IRS/).first()).toBeVisible();
    await expect(page.getByText(/FTB|California/).first()).toBeVisible();
  });

  test('exports shifts as CSV and rejects a bad import by line', async ({
    page
  }) => {
    await page.getByRole('link', { name: 'Settings' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Shifts (CSV)' }).click();
    const file = await (await download).path();
    const { readFile } = await import('node:fs/promises');
    const csv = await readFile(file, 'utf8');
    expect(csv.split('\r\n')[0]).toBe('date,platform,minutes,pay,tips,miles');

    await page.getByLabel('CSV file').setInputFiles({
      name: 'bad.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'date,platform,minutes,pay\n2026-02-30,doordash,60,10\n'
      )
    });
    await page.getByRole('button', { name: 'Import' }).click();
    await expect(page.getByRole('alert')).toContainText(
      'Line 2: date "2026-02-30" must be a real date'
    );

    await page.getByLabel('CSV file').setInputFiles({
      name: 'good.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'date,platform,minutes,pay\n2026-02-27,doordash,60,10\n'
      )
    });
    await page.getByRole('button', { name: 'Import' }).click();
    await expect(page.getByText('Imported 1 row.')).toBeVisible();
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`every page passes axe with colour contrast (${scheme})`, async ({
      page
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      for (const [link, ready] of [
        ['Dashboard', 'Key numbers'],
        ['Shifts', 'Logged shifts'],
        ['Expenses', 'Expenses'],
        ['Mileage', 'Business trips'],
        ['Taxes', 'Tax summary'],
        ['Settings', 'Your data']
      ] as const) {
        await page.getByRole('link', { name: link, exact: true }).click();
        await expect(
          page.getByRole('region', { name: ready }).first()
        ).toBeVisible();
        await expectAccessible(page);
      }
    });
  }
});

test('works on a phone @phone', async ({ page }) => {
  await startDemo(page);
  for (const link of ['Dashboard', 'Shifts', 'Taxes', 'Settings']) {
    await page.getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
});

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('privacy page is public and accessible', async ({ page }) => {
    await page.goto('/privacy');
    await expect(
      page.getByRole('heading', { name: 'Privacy', level: 1 })
    ).toBeVisible();
    await expectAccessible(page);
  });
});
