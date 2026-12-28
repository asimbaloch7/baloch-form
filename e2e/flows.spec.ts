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


test('draft campaign generates bilingual policies, requires review, saved dates and delivery configuration before publish', async ({ page }) => {
  const backend = await mockBackend(page, false, true);
  await page.goto('/admin');
  await signIn(page, 'owner@example.test');
  await page.getByRole('button', { name: 'Campaign', exact: true }).click();
  const publish = page.getByRole('button', { name: 'Publish campaign' });
  await expect(publish).toBeDisabled();
  await expect(page.getByText(/Review and approve the generated campaign rules/)).toBeVisible();
  await expect(page.getByText(/Brevo API key/)).toBeVisible();
  const approve = page.getByRole('button', { name: 'Save & approve rules' });
  await expect(approve).toBeDisabled();
  await expect(page.locator('textarea')).toHaveCount(0);
  await expect(page.getByText('The team has finalized the project idea.')).toBeVisible();
  const confirm = page.getByRole('checkbox', { name: /I have reviewed both generated policy texts/ });
  await confirm.check();
  await expect(approve).toBeEnabled();
  await page.getByLabel('Prize claim window').selectOption('14');
  await expect(confirm).not.toBeChecked();
  await expect(page.locator('.policy-preview-document').getByText(/14 calendar days/)).toBeVisible();
  await page.getByLabel('Delete student data').selectOption('7');
  await expect(page.locator('.policy-preview-document').getByText(/within 7 calendar days/)).toBeVisible();
  await page.locator('.policy-language').getByRole('button', { name: 'اردو' }).click();
  await expect(page.locator('.policy-preview-document').getByText(/تینوں شرائط پوری ہونے کے بعد/)).toBeVisible();
  await confirm.check();
  await approve.click();
  await expect(page.getByText('Campaign rules approved and saved.')).toBeVisible();
  await expect(publish).toBeDisabled();
  // An approved document remains the source of truth across a fresh dashboard mount.
  await page.reload();
  await page.getByRole('button', { name: 'Campaign', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Change policy settings' })).toBeVisible();
  await expect(page.locator('.policy-preview-document').getByText(/14 calendar days/)).toBeVisible();
  await page.getByRole('button', { name: 'Change policy settings' }).click();
  await expect(publish).toBeDisabled();
  await expect(approve).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel changes' }).click();
  await expect(page.locator('.policy-preview-document').getByText(/14 calendar days/)).toBeVisible();
  backend.configureEmail();
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(publish).toBeEnabled();
  const opens = page.getByLabel('Opens', { exact: true });
  const previous = await opens.inputValue();
  const earlier = new Date(Date.parse(previous + ':00Z') - 3600000).toISOString().slice(0,16);
  await opens.fill(earlier);
  await expect(publish).toBeDisabled();
  await page.getByRole('button', { name: 'Save schedule' }).click();
  await expect(publish).toBeEnabled();
  page.on('dialog', dialog => void dialog.accept());
  await publish.click();
  await expect(page.getByRole('button', { name: 'Close submissions' })).toBeVisible();
  expect(backend.actions).toContain('admin.reviewRules');
  expect(backend.actions).toContain('admin.configure');
  expect(backend.actions).toContain('admin.open');
  await page.goto('/privacy');
  await expect(page.getByText(/our team finalizes its project idea/)).toBeVisible();
  await expect(page.getByText(/within 7 calendar days after all three conditions are met/)).toBeVisible();
  await page.goto('/rules');
  await expect(page.getByText(/14 calendar days of the prize notification/)).toBeVisible();
  await expect(page.getByText(/Draft notice/)).toHaveCount(0);
});
