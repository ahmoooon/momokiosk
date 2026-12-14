import { expect, test, type Page } from '@playwright/test';
import { en, loginAsStaff } from './helpers/staff.ts';
import { createTestReservation, releaseTestReservations } from './helpers/db.ts';

// /staff/device sets up the iPad itself (M8 spec goal 5): which QR input the
// check-in screen offers, a sound test, and full screen.

const dv = en.staff.device;
test.afterEach(releaseTestReservations);

async function openDevice(page: Page): Promise<void> {
  await loginAsStaff(page);
  await page.goto('/staff/device');
  await expect(page.getByRole('heading', { level: 1, name: dv.title })).toBeVisible();
}

async function choose(page: Page, label: string): Promise<void> {
  await page.getByRole('radio', { name: label }).check();
  await expect(page.getByRole('status').filter({ hasText: dv.saved })).toBeVisible();
}

async function wedgeScan(page: Page, token: string): Promise<void> {
  await page.keyboard.type(token, { delay: 5 });
  await page.keyboard.press('Enter');
}

test('the Device tab is in the staff sections and needs the staff login', async ({ page }) => {
  await page.goto('/staff/device');
  await expect(page).toHaveURL(/\/staff\/login$/);
  await openDevice(page);
  const nav = page.getByRole('navigation', { name: en.staff.tabs.label });
  await expect(nav.locator('[aria-current="page"]')).toHaveText(en.staff.tabs.device);
  await expect(page.getByRole('radio', { name: dv.qr.both })).toBeChecked();
});

test('Camera only: the check-in screen shows the camera and ignores a scanner', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await openDevice(page);
  await choose(page, dv.qr.camera);
  await page.goto('/kiosk/check-in');
  await page.locator('[data-hydrated="true"]').waitFor();
  await expect(page.locator('video')).toHaveCount(1);
  await wedgeScan(page, r.qrToken);
  await page.waitForTimeout(1500);
  await expect(page.getByText(r.bookingId)).toHaveCount(0);
});

test('Scanner only: no camera opens, and a scanned booking QR is found', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await openDevice(page);
  await choose(page, dv.qr.scanner);
  await page.goto('/kiosk/check-in');
  await page.locator('[data-hydrated="true"]').waitFor();
  await expect(page.locator('video')).toHaveCount(0);
  await expect(page.getByText(en.kiosk.verify.scannerOnlyHint)).toBeVisible();
  await wedgeScan(page, r.qrToken);
  await expect(page.getByText(r.bookingId)).toBeVisible();
});

test('Both: camera and scanner work together, and the choice stays after a reload', async ({ page }) => {
  const r = await createTestReservation({ status: 'confirmed', arrivalOffset: 0, departureOffset: 2 });
  await openDevice(page);
  await choose(page, dv.qr.scanner);
  await choose(page, dv.qr.both);
  await page.reload();
  await expect(page.getByRole('radio', { name: dv.qr.both })).toBeChecked();
  await page.goto('/kiosk/check-in');
  await page.locator('[data-hydrated="true"]').waitFor();
  await expect(page.locator('video')).toHaveCount(1);
  await wedgeScan(page, r.qrToken);
  await expect(page.getByText(r.bookingId)).toBeVisible();
});

test('the sound test plays the keycard beeps and says so on screen', async ({ page }) => {
  await openDevice(page);
  await page.getByRole('button', { name: dv.sound.button }).click();
  await expect(page.getByTestId('sound-result')).toHaveText(new RegExp(`${dv.sound.playing}|${dv.sound.blocked}`));
});

test('full screen: a button where the browser allows it, instructions where it does not', async ({ page }) => {
  await openDevice(page);
  await expect(page.getByRole('button', { name: dv.fullscreen.button })).toBeVisible();

  await page.addInitScript(() => {
    for (const name of ['fullscreenEnabled', 'webkitFullscreenEnabled']) {
      Object.defineProperty(Document.prototype, name, { get: () => false, configurable: true });
    }
  });
  await page.reload();
  await expect(page.getByRole('button', { name: dv.fullscreen.button })).toHaveCount(0);
  await expect(page.getByText(dv.fullscreen.unsupported)).toBeVisible();
});
