import { expect, test } from '@playwright/test';
import { settled, signUp, still, twoStep } from './help';

test('a member and a stranger cannot enter the studio', async ({ page }) => {
  await still(page);
  for (const u of ['/studio', '/studio/people', '/studio/parts/pistons']) { await page.goto(u); await expect(page).toHaveURL(/sign-in/); }
  await signUp(page);
  for (const u of ['/studio', '/studio/people', '/studio/log', '/studio/parts/pistons']) {
    await page.goto(u);
    await expect(page.getByRole('heading', { name: 'This page is not for your account' })).toBeVisible();
    await expect(page.getByText('Release 1')).toHaveCount(0);
  }
  expect((await page.request.post('/api/outbox')).status()).toBe(404);
  expect((await page.request.put('/api/uploads/00000000-0000-4000-8000-000000000000?token=x.y', { data: 'x' })).status()).toBe(404);
  expect((await page.request.get('/api/preview?token=x.y')).status()).toBe(404);
});
test('the owner edits, previews, approves, publishes and goes back', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await signUp(page, 'owner@example.com', 'Olive Owner');
  await page.goto('/studio');
  await expect(page.getByRole('heading', { name: 'One more step' })).toBeVisible();
  await twoStep(page);
  await page.goto('/studio');
  await expect(page.getByText('Everything needed is there')).toBeVisible();

  const visitor = await (await browser.newContext()).newPage();
  await still(visitor);
  const seen = async (text: string) => { await visitor.goto('/m4/engine/sump'); return (await visitor.content()).includes(text); };

  await page.goto('/studio/parts/sump');
  const box = page.getByLabel('What it is', { exact: true });
  const old = await box.inputValue();
  await box.fill('NEW WORDS about the oil pan under the engine.');
  await page.getByRole('button', { name: 'Save as draft' }).first().click();
  await expect(page.getByText('Draft', { exact: true })).toBeVisible();
  expect(await seen('NEW WORDS')).toBe(false);
  // publishing without approval leaves the draft out
  await page.goto('/studio/releases');
  await expect(page.getByText(/will be left out: sump/)).toBeVisible();
  await page.getByLabel('What changed?').fill('Nothing approved yet');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText(/1 unapproved change left out/)).toBeVisible();
  expect(await seen('NEW WORDS')).toBe(false);
  // a preview link shows it to someone without an account
  await page.getByRole('button', { name: 'Make a preview link' }).click();
  const link = (await page.getByRole('link', { name: /api\/preview/ }).getAttribute('href'))!;
  const guest = await (await browser.newContext()).newPage();
  await still(guest);
  await guest.goto(link);
  await guest.goto('/m4/engine/sump');
  await expect(guest.getByText('NEW WORDS')).toBeVisible();
  await guest.getByRole('link', { name: 'End preview' }).click();
  await guest.goto('/m4/engine/sump');
  await expect(guest.getByText('NEW WORDS')).toHaveCount(0);
  // approve and publish
  await page.goto('/studio/parts/sump');
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Approved', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Draft', { exact: true })).toHaveCount(0);
  await page.goto('/studio/releases');
  await page.getByLabel('What changed?').fill('New text for the sump');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Published.')).toBeVisible();
  expect(await seen('NEW WORDS')).toBe(true);
  // back to the first one
  await page.getByRole('button', { name: 'Go back to release 1', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Go back to release 1', exact: true })).toHaveCount(0);
  expect(await seen('NEW WORDS')).toBe(false);
  expect(await seen(old.slice(0, 20))).toBe(true);
  await page.goto('/studio/log');
  await expect(page.getByText(/release\.rollback/)).toBeVisible();
  await expect(page.getByText(/part\.edit, sump/)).toBeVisible();

  // a fact needs an official source or two independent ones
  await page.goto('/studio/parts/oil-pump');
  const add = page.locator('form', { has: page.getByRole('button', { name: 'Add fact' }) });
  await add.getByLabel('What is measured').fill('Test value');
  await add.getByLabel('Value as the source writes it').fill('1 bar');
  await add.getByRole('textbox', { name: 'Version' }).fill('Competition'); await add.getByRole('textbox', { name: 'Market' }).fill('Europe'); await add.getByRole('textbox', { name: 'Year' }).fill('2021');
  await add.getByRole('button', { name: 'Add fact' }).click();
  await expect(add.getByText(/Not done: sources/)).toBeVisible();

  // link an object in the 3D editor
  await settled(page);
  await page.getByRole('button', { name: 'Link by clicking the model' }).click();
  const canvas = (await page.getByTestId('editor').boundingBox())!;
  await page.mouse.click(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await expect(page.getByText(/^Clicked: /)).toBeVisible();
  // the pump itself was in the middle, so the click unlinked it; saving without an object must not be publishable
  await expect(page.getByText('A part without an object cannot be published.')).toBeVisible();
  await page.mouse.click(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await expect(page.getByRole('button', { name: /^Unlink / })).toHaveCount(1);
  await page.getByRole('slider', { name: 'Movement: Up and down' }).fill('-0.5');
  await page.getByRole('button', { name: 'Use the camera as it is now' }).click();
  await page.getByRole('button', { name: 'Save placement as draft' }).click();
  await expect(page.getByText('Saved as draft')).toBeVisible();

  // a file that only pretends to be a model
  await page.goto('/studio/files');
  await page.getByLabel(/GLB file/).setInputFiles({ name: 'car.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('<script>alert(1)</script> not a model') });
  await page.getByRole('button', { name: 'Upload and check' }).click();
  await expect(page.getByText('This is not a GLB file.')).toBeVisible();
  await page.goto('/studio/people');
  await page.getByLabel('Role of Olive Owner').selectOption('member');
  await expect(page.getByText(/There must always be one owner/)).toBeVisible();
});
