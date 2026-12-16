import { expect, test } from '@playwright/test';

// A fresh, signed-out browser: not the shared demo session.
test.use({ storageState: { cookies: [], origins: [] } });

const email = `maria.${Date.now()}@example.com`;
const password = 'correct horse battery';

test('sign up, log, edit and delete a shift, sign out and back in', async ({
  page
}) => {
  await page.goto('/shifts');
  await expect(page).toHaveURL(/\/login$/); // signed-out users are sent to sign in

  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByRole('heading', { name: 'No shifts in this range' })
  ).toBeVisible();

  await page.getByRole('link', { name: 'Shifts' }).click();
  const form = page.getByRole('form', { name: 'Log a shift' });
  await form
    .getByRole('combobox', { name: 'App', exact: true })
    .selectOption('doordash');
  await form.getByRole('spinbutton', { name: 'Hours', exact: true }).fill('4');
  await form
    .getByRole('spinbutton', { name: 'Minutes', exact: true })
    .fill('0');
  await form.getByRole('textbox', { name: 'App pay ($)' }).fill('70');
  await form.getByRole('textbox', { name: 'Tips ($)' }).fill('30');
  await form.getByRole('textbox', { name: 'Miles driven' }).fill('40');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved shift.');
  const list = page.getByRole('region', { name: 'Logged shifts' });
  await expect(list).toContainText('$100.00');

  // $100 earned over 4 hours, no expenses: true hourly pay $25.00
  await page.getByRole('link', { name: 'Dashboard' }).click();
  const kpis = page.getByRole('region', { name: 'Key numbers' });
  await expect(kpis).toContainText('$25.00');
  await expect(kpis).toContainText('$100.00');

  await page.getByRole('link', { name: 'Shifts' }).click();
  await page.getByRole('button', { name: /^Edit DoorDash shift on/ }).click();
  await page
    .getByRole('form', { name: 'Edit shift' })
    .getByRole('textbox', { name: 'Tips ($)' })
    .fill('50');
  await page
    .getByRole('form', { name: 'Edit shift' })
    .getByRole('button', { name: 'Save' })
    .click();
  await expect(page.getByRole('status')).toHaveText('Updated shift.');
  await expect(list).toContainText('$120.00');

  await page.getByRole('button', { name: /^Delete DoorDash shift on/ }).click();
  await page
    .getByRole('button', { name: /^Confirm: delete DoorDash shift on/ })
    .click();
  await expect(list).not.toContainText('$120.00');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong password here');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText(
    /incorrect|invalid|wrong/i
  );
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(
    page
      .getByRole('region', { name: 'Key numbers' })
      .or(page.getByRole('heading', { name: 'No shifts in this range' }))
  ).toBeVisible();
});
