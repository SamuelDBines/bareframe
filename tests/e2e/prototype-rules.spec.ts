import { expect, test, type Page } from '@playwright/test';

/** Rules on links, fields that fill themselves in, and the zoomed-out map. */

async function play(page: Page, slug: string) {
	await page.goto(`/#/demo/${slug}`);
	await page.getByTestId('flow-mode-prototype').click();
	await expect(page.getByTestId('prototype-player')).toBeVisible();
	return page.getByTestId('proto-screen');
}

async function openStudioB(page: Page) {
	const screen = await play(page, 'commerce-booking');
	await screen.getByRole('button', { name: 'See Studio B' }).click();
	await expect(page.getByText(/Studio B · step 2/)).toBeVisible();
	return screen;
}

test('one button leads to different pages, depending on the answer', async ({ page }) => {
	const screen = await openStudioB(page);
	const ask = page.getByTestId('proto-ask');
	const hold = screen.getByRole('button', { name: 'Hold this time' });

	await hold.click();
	await expect(ask).toContainText('Is it free?');
	await ask.getByRole('button', { name: 'No' }).click();
	await expect(page.getByText(/Time taken · step 3/)).toBeVisible();

	// Going back lets you choose again; this time from the keyboard.
	await page.getByRole('button', { name: 'Back', exact: true }).click();
	await hold.click();
	await expect(ask.getByRole('button', { name: 'Yes' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(ask).toHaveCount(0);
	await hold.click();
	await page.keyboard.press('1');
	await expect(page.getByText(/Pay · step 3/)).toBeVisible();
});

test('zooming out shows every path, the one taken, and lets you jump', async ({ page }) => {
	const screen = await openStudioB(page);
	await screen.getByRole('button', { name: 'Hold this time' }).click();
	await page.getByTestId('proto-ask').getByRole('button', { name: 'Yes' }).click();
	await page.getByTestId('proto-map-toggle').click();

	const map = page.getByTestId('proto-map');
	await expect(map.getByRole('button')).toHaveCount(5);
	await expect(map.getByRole('button', { name: 'Pay, you are here' })).toHaveAttribute('aria-current', 'step');
	await expect(map.locator('[data-link]')).toHaveCount(5);
	await expect(map.locator('.is-taken text')).toHaveText(['See Studio B', 'Is it free? Yes']);
	await expect(page.getByRole('group', { name: 'Is it free?' }).getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'true');

	await map.getByRole('button', { name: 'Go to Time taken' }).click();
	await expect(map).toHaveCount(0);
	await expect(page.getByText(/Time taken · step 4/)).toBeVisible();
	await page.getByRole('button', { name: 'Back', exact: true }).click();
	await expect(page.getByText(/Pay · step 3/)).toBeVisible();
});

test('a clicked field fills itself in, and a date picker picks tomorrow at 10:00', async ({ page }) => {
	const screen = await openStudioB(page);
	const picker = screen.locator('.bf-datepicker');
	await picker.click();
	await expect(page.locator('.bf-datepicker__popover')).toBeVisible();
	await expect(page.locator('.bf-datepicker__popover')).toHaveCount(0);
	const tomorrow = await page.evaluate(() => {
		const d = new Date();
		d.setDate(d.getDate() + 1);
		return [d.getDate(), d.getMonth() + 1, d.getFullYear()].map(String);
	});
	const segment = (type: string) => picker.locator(`[data-type="${type}"]`);
	for (const [i, type] of ['day', 'month', 'year', 'hour', 'minute'].entries()) {
		const text = (await segment(type).textContent())!;
		expect(Number(text), type).toBe(Number(tomorrow[i] ?? ['10', '0'][i - 3]));
	}

	await screen.getByRole('button', { name: 'Hold this time' }).click();
	await page.getByTestId('proto-ask').getByRole('button', { name: 'Yes' }).click();
	const email = screen.getByLabel('Email');
	await email.click();
	// Letter by letter.
	await expect(email).toHaveValue(/^alex?@?$|^al/);
	await expect(email).toHaveValue('alex@example.com');
	// Anyone can still type their own.
	await email.fill('me@example.org');
	await expect(email).toHaveValue('me@example.org');
});

test('fill in the whole page, with your own example details', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const screen = await openStudioB(page);
	await screen.getByRole('button', { name: 'Hold this time' }).click();
	await page.getByTestId('proto-ask').getByRole('button', { name: 'Yes' }).click();

	await page.getByRole('button', { name: 'Example details' }).click();
	const details = page.getByTestId('proto-sample');
	await details.getByLabel('Email').fill('kim@example.com');
	await details.getByRole('button', { name: 'Done' }).click();
	await page.getByTestId('proto-fill').click();
	await expect(screen.getByLabel('Email')).toHaveValue('kim@example.com');
	await expect(screen.getByLabel('Card number')).toHaveValue('4242 4242 4242 4242');
	await expect(page.getByTestId('proto-fill')).toBeDisabled();

	// What was filled in is still there after moving on and back.
	await screen.getByRole('button', { name: 'Pay £48.00' }).click();
	await page.getByRole('button', { name: 'Back', exact: true }).click();
	await expect(screen.getByLabel('Email')).toHaveValue('kim@example.com');
	await page.getByRole('button', { name: 'Restart' }).click();
	await expect(page.getByText(/Studios · step 1/)).toBeVisible();
});

test('a button that goes nowhere says so', async ({ page }) => {
	const screen = await openStudioB(page);
	await screen.getByRole('button', { name: 'My bookings' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'My bookings' })).toContainText('isn’t linked to a page yet');
});

test('the phone scrolls without a scrollbar sticking out of its round corners', async ({ page }) => {
	const screen = await play(page, 'find-a-walk');
	await page.getByTestId('prototype-player').getByRole('button', { name: 'Mobile' }).click();
	const seen = await screen.evaluate((el) => {
		el.scrollTop = 40;
		return { bar: (el as HTMLElement).offsetWidth - el.clientWidth, style: getComputedStyle(el).scrollbarWidth, scrolled: el.scrollTop };
	});
	expect(seen).toEqual({ bar: 0, style: 'none', scrolled: 40 });
});
