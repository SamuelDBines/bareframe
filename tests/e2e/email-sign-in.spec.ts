import { expect, test, type Page } from '@playwright/test';

/** Signing up with a code sent by email, against a stand-in API. */

async function withApi(page: Page, emailSignIn: boolean) {
	let signedIn = false;
	const user = { id: 1, login: 'ada', name: null, avatarUrl: null, email: 'ada@example.com', github: false };
	await page.route(/\/api\//, async (route) => {
		const path = new URL(route.request().url()).pathname;
		const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
		if (path === '/api/healthz') return route.fulfill({ body: 'ok' });
		if (path === '/api/me') return json({ user: signedIn ? user : null, features: { ai: true, emailSignIn } });
		if (path === '/api/auth/email/code') return json({ ok: true });
		if (path === '/api/auth/email/verify') {
			signedIn = route.request().postDataJSON().code === '123456';
			return signedIn ? json({ ok: true }) : json({ error: 'wrong_code', message: 'That code is wrong or has expired.' }, 400);
		}
		if (path === '/api/account/tokens') return json({ tokens: [] });
		return json([]);
	});
}

test('a code sent by email signs you in and takes you back', async ({ page }) => {
	await withApi(page, true);
	await page.goto('/#/app/settings');
	await page.getByRole('main').getByRole('link', { name: 'Sign in', exact: true }).click();
	await expect(page.getByRole('link', { name: 'Continue with GitHub' })).toBeVisible();

	await page.getByLabel('Email').fill('ada@example.com');
	await page.getByRole('button', { name: 'Email me a code' }).click();
	const code = page.getByLabel('Code');
	await expect(code).toBeFocused();
	await code.fill('000000');
	await code.press('Enter');
	await expect(page.getByText('That code is wrong or has expired.')).toBeVisible();

	await code.fill('123456');
	await code.press('Enter');
	await expect(page).toHaveURL(/#\/app\/settings$/);
	await expect(page.getByTestId('account-settings-page')).toContainText('Signed in with your email');
});

test('only GitHub is offered until email is set up', async ({ page }) => {
	await withApi(page, false);
	await page.goto('/#/sign-up');
	await expect(page.getByRole('link', { name: 'Continue with GitHub' })).toBeVisible();
	await expect(page.getByTestId('email-sign-in')).toHaveCount(0);
});
