import { expect, test as setup } from '@playwright/test';

// Path must match DEMO_STATE in playwright.config.ts.
const DEMO_STATE = 'test-results/.auth/demo.json';

// One demo account for the whole run: the API allows 5 demos a minute per IP.
setup('start a demo session', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Try the demo, no sign-up' }).click();
  await expect(page.getByRole('region', { name: 'Key numbers' })).toBeVisible();
  await page.context().storageState({ path: DEMO_STATE });
});
