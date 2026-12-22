import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { BOOKING_ID_REGEX } from '../../lib/ids/booking-id.ts';
import { addDays, klToday } from '../../lib/time.ts';
import { testEmail } from './helpers/db.ts';

const en = JSON.parse(readFileSync('messages/en.json', 'utf8'));
const today = klToday();

async function search(page: Page, arrival: string, departure: string, guests: string) {
  await page.getByLabel(en.book.search.arrival).fill(arrival);
  await page.getByLabel(en.book.search.departure).fill(departure);
  await page.getByLabel(en.book.search.guests).selectOption(guests);
  await page.getByRole('button', { name: en.book.search.submit }).click();
}

test('the booking home shows a MoMo photo and three colour-block room types with demo rates', async ({ page }) => {
  await page.goto('/book');
  await expect(page.locator('img[src*="momo-hero-1"]')).toBeVisible();
  const cards = page.getByRole('article');
  await expect(cards).toHaveCount(3);
  const fills = ['rgb(251, 206, 129)', 'rgb(148, 164, 151)', 'rgb(245, 155, 126)'];
  for (const [i, card] of (await cards.all()).entries()) {
    await expect(card).toContainText(en.book.demoRate);
    await expect(card.getByTestId('room-type-block')).toHaveCSS('background-color', fills[i]);
  }
});

test('a guest books a Queen room and gets an opaque QR', async ({ page }) => {
  let posts = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/api/book/reservations')) posts++;
  });

  await page.goto('/book');
  await search(page, today, addDays(today, 2), '2');
  await expect(page).toHaveURL(/\/book\/select\?/);
  await page.getByRole('article').filter({ hasText: 'Queen Room' }).getByRole('link', { name: en.book.select.choose }).click();

  await expect(page).toHaveURL(/\/book\/details\?/);
  await page.getByLabel(en.book.details.name).fill('E2E Guest');
  await page.getByLabel(en.book.details.email).fill(testEmail());
  await expect(page.getByText(en.payment.demoBadge)).toBeVisible();
  await expect(page.getByLabel(en.payment.cardNumber)).toBeDisabled();

  await page.getByRole('button', { name: /^Pay/ }).dblclick();
  await expect(page).toHaveURL(/\/book\/confirmation$/, { timeout: 15_000 });
  expect(posts).toBe(1);

  const bookingId = (await page.getByTestId('booking-id').textContent())?.trim() ?? '';
  expect(bookingId).toMatch(BOOKING_ID_REGEX);
  await expect(page.getByTestId('room-number')).toHaveText(/^[1-4]0[1-5]$/);
  const payload = (await page.locator('figure[data-qr-payload]').getAttribute('data-qr-payload')) ?? '';
  expect(payload).toMatch(/^[0-9a-f]{32}$/);
  expect(payload).not.toContain('E2E');
  expect(payload).not.toContain('@');

  await page.reload();
  await expect(page.getByTestId('booking-id')).toHaveText(bookingId);
});

test('departure must be after arrival', async ({ page }) => {
  await page.goto('/book');
  await search(page, addDays(today, 1), addDays(today, 1), '1');
  await expect(page.getByRole('alert').filter({ hasText: en.errors.departure_before_arrival })).toBeVisible();
  await expect(page).toHaveURL(/\/book$/);
});

test('the API refuses more guests than the room holds', async ({ request }) => {
  const avail = await request.get(`/api/book/availability?arrival=${addDays(today, 40)}&departure=${addDays(today, 41)}&guests=1`);
  expect(avail.status()).toBe(200);
  const { roomTypes } = await avail.json();
  const res = await request.post('/api/book/reservations', {
    data: {
      roomTypeId: roomTypes[0].id,
      arrival: addDays(today, 40),
      departure: addDays(today, 41),
      guests: 9,
      guestName: 'E2E Guest',
      guestEmail: testEmail(),
    },
  });
  expect(res.status()).toBe(400);
  expect(await res.json()).toEqual({ error: 'invalid_guests' });
});
