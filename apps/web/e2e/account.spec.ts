import { expect, test } from '@playwright/test';
import { PASSWORD, mailTo, signUp, still, totp, twoStep } from './help';

test('sign up, save a part and a note, take the data home, delete everything', async ({ page, browser }) => {
  const email = await signUp(page);
  await page.goto('/m4/engine/turbo-front');
  await page.getByRole('button', { name: 'Save to garage' }).click();
  await expect(page.getByRole('link', { name: 'In your garage' })).toBeVisible();
  await page.getByLabel('Your private note').fill('Looks heavier than I thought');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.goto('/garage');
  await expect(page.getByRole('link', { name: 'Front turbocharger' }).first()).toBeVisible();
  await expect(page.getByText('Looks heavier than I thought')).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await signUp(other);
  await expect(other.getByText('Looks heavier')).toHaveCount(0);
  expect(JSON.stringify(await (await other.request.get('/api/export')).json())).not.toContain('heavier');

  const mine = await page.request.get('/api/export');
  expect(await mine.text()).toContain('Looks heavier');
  await page.goto('/account');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByLabel('Your password').last().fill(PASSWORD);
  await page.getByRole('button', { name: 'Delete everything' }).click();
  await expect(page).toHaveURL(/\/m4$/);
  expect((await page.request.get('/api/export')).status()).toBe(404);
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText(/Not done/)).toBeVisible();
});
test('a car is saved with its paint and view', async ({ page }) => {
  await signUp(page);
  await page.goto('/m4?paint=moss&wheels=bronze');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Save this view to your garage').fill('Green one');
  await page.getByRole('button', { name: 'Save view' }).click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.goto('/garage');
  await expect(page.getByText('Moss green, satin bronze wheels')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Green one' })).toHaveAttribute('href', /paint=moss/);
  await page.getByRole('button', { name: 'Remove Green one' }).click();
  await expect(page.getByText('Nothing saved yet')).toBeVisible();
});
test('two-step sign-in asks for a code, and a backup code works once', async ({ page }) => {
  const email = await signUp(page);
  const { secret, backup } = await twoStep(page);
  const enter = async () => {
    await page.goto('/account');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/m4$/);
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Enter your code' })).toBeVisible();
  };
  await enter();
  await page.getByLabel('Code').fill('000000');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/Not done/)).toBeVisible();
  await page.getByLabel('Code').fill(totp(secret));
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Your garage' })).toBeVisible();
  for (const works of [true, false]) {
    await enter();
    await page.getByRole('button', { name: 'Use a backup code' }).click();
    await page.getByLabel('Backup code').fill(backup);
    await page.getByRole('button', { name: 'Continue' }).click();
    if (works) await expect(page.getByRole('heading', { name: 'Your garage' })).toBeVisible();
    else await expect(page.getByText(/Not done/)).toBeVisible();
    if (works) await page.goto('/account');
  }
});
test('a passkey signs in without a password', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await signUp(page);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Add a passkey' }).click();
  await expect(page.getByText(/^This device/)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/m4$/);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Use a passkey' }).click();
  await expect(page.getByRole('heading', { name: 'Your garage' })).toBeVisible();
});
test('a forgotten password can be replaced, and the answer never says who has an account', async ({ page }) => {
  const email = await signUp(page);
  await page.context().clearCookies();
  await still(page);
  for (const who of ['nobody@example.com', email]) {
    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Forgot your password?' }).click();
    await page.getByLabel('Email').fill(who);
    await page.getByRole('button', { name: 'Send me a link' }).click();
    await expect(page.getByText('If there is an account with this address')).toBeVisible();
  }
  await page.goto(await mailTo(email, /Choose a new password/));
  await page.getByLabel('New password').fill('another long password');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page).toHaveURL(/sign-in/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('another long password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your garage' })).toBeVisible();
});
test('signing in never leads to another site', async ({ page }) => {
  await still(page);
  await page.goto('/sign-in?next=//evil.example');
  expect(await page.content()).not.toContain('"next":"//evil');
  const r = await page.request.post('/api/auth/sign-in/email', { headers: { origin: 'https://evil.example' }, data: { email: 'a@example.com', password: PASSWORD } });
  expect(r.status()).toBe(403);
});
