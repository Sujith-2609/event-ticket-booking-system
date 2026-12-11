import { test, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
test.use({ baseURL: process.env.BROWSER_TEST_URL });

async function register(page: Page, email: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Browser-test-123');
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'The event index.' }),
  ).toBeVisible();
}
async function capture(page: Page, name: string) {
  if (!process.env.CAPTURE_SCREENSHOTS) return;
  mkdirSync('docs/screenshots', { recursive: true });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.screenshot({
    path: 'docs/screenshots/' + name + '.png',
    animations: 'disabled',
  });
}
test('customer registers, filters, books two tickets, cancels and logs back in', async ({
  page,
}) => {
  await register(page, 'reader@example.test');
  await capture(page, 'catalog');
  await page
    .getByRole('searchbox', { name: 'Search by name' })
    .fill('After Hours');
  await expect(page.locator('article.event-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Book tickets' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tickets').fill('2');
  await dialog.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByText('2 tickets', { exact: true })).toBeVisible();
  await capture(page, 'my-bookings');
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Confirm cancellation' })
    .click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Email address').fill('reader@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Browser-test-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'The event index.' }),
  ).toBeVisible();
});
test('admin creates, edits, replenishes and removes a listing', async ({
  page,
}) => {
  await register(page, 'organizer@example.test');
  // Promote through the same local CLI available to an operator.
  const path = process.env.BROWSER_TEST_DB!;
  execFileSync(
    process.execPath,
    ['server/admin.ts', 'organizer@example.test'],
    { env: { ...process.env, DB_PATH: path } },
  );
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Email address').fill('organizer@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Browser-test-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: 'Manage events' }).click();
  await page.getByRole('button', { name: 'New event' }).click();
  const form = page.getByRole('dialog');
  for (const [label, value] of [
    ['Event name', 'Saturday Set'],
    ['Event code', 'SAT-01'],
    ['Venue', 'Gallery'],
    ['Category', 'Concert'],
    ['Starts at', '2035-08-22T18:00'],
    ['Ticket price', '18'],
    ['Available seats', '5'],
  ])
    await form.getByLabel(label, { exact: true }).fill(value);
  await form.getByRole('button', { name: 'Save event' }).click();
  const row = page.getByRole('article').filter({ hasText: 'Saturday Set' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Edit' }).click();
  await form.getByLabel('Event name').fill('Saturday Set II');
  await form.getByRole('button', { name: 'Save event' }).click();
  await row.getByRole('button', { name: 'Add seats' }).click();
  await form.getByLabel('Additional seats').fill('7');
  await form.getByRole('button', { name: 'Add seats' }).click();
  await expect(row.getByText('12 seats', { exact: true })).toBeVisible();
  await capture(page, 'organizer');
  await row.getByRole('button', { name: 'Delete' }).click();
  await form.getByRole('button', { name: 'Delete event' }).click();
  await expect(row).toHaveCount(0);
});
test('mobile catalog fits the viewport and sold-out tickets cannot be booked', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page, 'mobile@example.test');
  const soldOut = page
    .locator('article.event-card')
    .filter({ hasText: 'The Tempest' });
  await expect(
    soldOut.getByRole('button', { name: 'Sold out' }),
  ).toBeDisabled();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await capture(page, 'mobile');
});
