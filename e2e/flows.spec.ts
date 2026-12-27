import { test, expect, type Page } from '@playwright/test';
import { mockBackend, verificationToken } from './mockBackend';

async function signIn(page: Page, email: string) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('full survey validates, submits to the API, resends, and increments the public verified count', async ({ page }) => {
  const backend = await mockBackend(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Start the 5-minute survey' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Choose your education level.')).toBeVisible();
  await page.getByLabel('University', { exact: true }).check();
  await page.getByLabel('Public / Government', { exact: true }).check();
  await page.getByLabel('18 or older', { exact: true }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Describe your problem').fill('The announcements are scattered through many class groups.');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Every day', { exact: true }).check();
  await page.getByRole('button', { name: '4', exact: true }).click();
  await page.getByLabel('Time', { exact: true }).check();
  await page.getByLabel('15–30 minutes', { exact: true }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Use a manual method', { exact: true }).check();
  await page.getByLabel('Partially', { exact: true }).check();
  await page.getByLabel('Remaining gap').fill('Information is scattered.');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Desired outcome').fill('Find instructions in one place.');
  await page.getByLabel('Email address', { exact: true }).fill('student@example.com');
  await page.getByLabel('I agree to the privacy notice and prize draw rules.').check();
  await expect(page.getByText('Security check complete')).toBeVisible();
  await page.getByRole('button', { name: 'Submit & enter draw' }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.getByRole('link', { name: 'Request a new verification link' }).click();
  await page.getByLabel('Email used in your survey').fill('student@example.com');
  await expect(page.getByText('Security check complete')).toBeVisible();
  await page.getByRole('button', { name: 'Request verification email' }).click();
  await expect(page.getByText(/If there is an eligible pending submission/)).toBeVisible();
  await page.goto('/verify?token=' + verificationToken);
  await page.getByRole('button', { name: 'Confirm email' }).click();
  await expect(page.getByRole('heading', { name: 'You’re entered!' })).toBeVisible();
  await page.getByRole('link', { name: 'View participation' }).click();
  await expect(page.getByRole('heading', { name: 'Every voice counts.' })).toBeVisible();
  await expect(page.locator('.stats-card strong')).toHaveText('1');
  expect(backend.actions).toEqual(expect.arrayContaining(['submit', 'resend', 'verify']));
});

test('no-problem path needs guardian permission for minors, supports Urdu and fits a mobile viewport', async ({ page }) => {
  await mockBackend(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/survey');
  await page.getByLabel('Matric (Class 9–10)', { exact: true }).check();
  await page.getByLabel('Private', { exact: true }).check();
  await page.getByLabel('Under 18', { exact: true }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Guardian permission is required.')).toBeVisible();
  await page.getByLabel('I have permission from my parent or guardian to participate and use their email for the draw.').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('I did not experience a significant problem.').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Final step' })).toBeVisible();
  await expect(page.getByText('Guardian email address', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'اردو' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('authorized admin filters, tags, exports, and respects closing and scheduled draw', async ({ page }) => {
  const backend = await mockBackend(page, true);
  await page.goto('/admin/dashboard');
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible();
  expect(backend.actions).not.toContain('admin.overview');
  await signIn(page, 'owner@example.test');
  await expect(page.getByText('Verified responses', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Responses', exact: true }).click();
  await page.getByLabel('Education level').selectOption('matric');
  await expect(page.getByText('1 matching responses')).toBeVisible();
  await page.locator('.response-summary').first().click();
  await page.getByLabel('Research category').selectOption('Academic information');
  await expect(page.getByLabel('Research category')).toHaveValue('Academic information');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('student-voice-research.csv');
  await page.getByRole('button', { name: 'Campaign', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Run lucky draw' })).toBeDisabled();
  page.on('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Close submissions' }).click();
  await expect(page.getByRole('button', { name: 'Run lucky draw' })).toBeDisabled();
  backend.advanceDraw();
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.getByRole('button', { name: 'Run lucky draw' }).click();
  await expect(page.getByText('Selected winner', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Run lucky draw' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible();
  await page.goto('/admin/dashboard');
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible();
});

test('public visitor sees the Admin footer link but a direct dashboard URL stays protected', async ({ page }) => {
  const backend = await mockBackend(page);
  await page.goto('/');
  await page.locator('footer').getByRole('link', { name: 'Admin', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible();
  await page.goto('/admin/dashboard');
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Survey dashboard' })).toHaveCount(0);
  expect(backend.actions).not.toContain('admin.overview');
});

test('authenticated ordinary user cannot mount the admin dashboard or fetch private responses', async ({ page }) => {
  const backend = await mockBackend(page);
  await page.goto('/admin');
  await signIn(page, 'student@example.test');
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Survey dashboard' })).toHaveCount(0);
  expect(backend.actions).toContain('admin.session');
  expect(backend.actions).not.toContain('admin.overview');
});

test('revocation removes already displayed private data', async ({ page }) => {
  const backend = await mockBackend(page, true);
  await page.goto('/admin');
  await signIn(page, 'owner@example.test');
  await expect(page.getByText('Verified responses', { exact: true }).first()).toBeVisible();
  backend.revokeAdmin();
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Survey dashboard' })).toHaveCount(0);
});
