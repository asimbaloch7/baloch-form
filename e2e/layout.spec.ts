import { test, expect } from '@playwright/test';
import { mockBackend } from './mockBackend';

test('survey begins above the fold on desktop and mobile, including Urdu', async ({ page }) => {
  await mockBackend(page, true);
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : 844 });
    await page.goto('/');
    await expect(page.getByRole('radio', { name: 'University', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole('radio', { name: 'University', exact: true })).toBeInViewport();
  }
  await page.getByRole('button', { name: 'اردو' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
