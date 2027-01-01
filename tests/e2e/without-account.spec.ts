import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Designing without an account, then signing in, against a stand-in API. */

type Saved = { id: string; document: { project: { name: string; pages: { name: string }[]; connectors: unknown[] } } };
type Server = { signedIn: boolean; projects: Map<string, Saved>; imports: number; failImports: boolean };

async function withApi(page: Page): Promise<Server> {
	const server: Server = { signedIn: false, projects: new Map(), imports: 0, failImports: false };
	await page.context().route(/\/api\//, async (route) => {
		const req = route.request();
		const path = new URL(req.url()).pathname;
		const json = (body: unknown, status = 200) => route.fulfill({ status, json: body });
		if (path === '/api/healthz') return route.fulfill({ body: 'ok' });
		if (path === '/api/me') {
			const user = { id: 1, login: 'ada', name: null, avatarUrl: null, email: 'ada@example.com' };
			return json({ user: server.signedIn ? user : null, features: { ai: true, emailSignIn: true } });
		}
		if (path === '/api/auth/email/code') return json({ ok: true });
		if (path === '/api/auth/email/verify') {
			server.signedIn = true;
			return json({ ok: true });
		}
		if (!server.signedIn) return json({ error: 'Unauthorized' }, 401);
		if (path === '/api/projects/import') {
			// fixtures.ts treats a logged 5xx as a failure, so refuse with a limit instead.
			if (server.failImports) return json({ error: 'project_limit', message: 'You can have up to 200 projects. Delete one to make room.' }, 404);
			const body = req.postDataJSON() as Saved;
			server.imports += 1;
			server.projects.set(body.id, body);
			return json({ id: body.id, name: body.document.project.name, version: 1 }, 201);
		}
		if (path === '/api/projects') {
			return json({ projects: [...server.projects.values()].map((p) => ({ id: p.id, name: p.document.project.name, version: 1, updatedAt: '2026-12-01T10:00:00Z' })) });
		}
		const project = server.projects.get(path.split('/')[3] ?? '');
		if (project && path.endsWith('/document')) return json({ version: 2 });
		if (project && path.endsWith(project.id)) return json({ id: project.id, name: project.document.project.name, version: 1, document: project.document });
		if (path.endsWith('/events')) return route.fulfill({ contentType: 'text/event-stream', body: '' });
		if (path.endsWith('/reviews')) return json({ runs: [] });
		if (path.endsWith('/screen-designs')) return json({ designs: [] });
		return json({ error: 'not_found' }, 404);
	});
	return server;
}

async function startProject(page: Page, name = 'Dog walks') {
	await page.goto('/#/');
	await page.getByRole('link', { name: 'design one yourself' }).click();
	await page.getByTestId('new-project').click();
	await page.getByTestId('project-name').fill(name);
	await page.getByTestId('save-project-name').click();
	await expect(page.getByTestId('page-canvas')).toBeVisible({ timeout: 30_000 });
	await expect(page.getByTestId('save-state')).toHaveText('Saved in this browser');
}

/** Rename the project: an edit that works the same on a phone and a desktop. */
async function rename(page: Page, name: string) {
	await page.getByTestId('rename-project').fill(name);
	await page.getByTestId('rename-project').press('Enter');
}

async function signIn(page: Page) {
	await page.getByLabel('Email').fill('ada@example.com');
	await page.getByRole('button', { name: 'Email me a code' }).click();
	await page.getByLabel('Code').fill('123456');
	await page.getByLabel('Code').press('Enter');
}

test('design, reload, then sign in and find it in the account once', async ({ page }) => {
	const server = await withApi(page);
	await startProject(page);
	await page.getByTestId('blank-page').getByRole('button').first().click();
	await rename(page, 'Weekend walks');
	// Straight away, before the save would have happened by itself.
	await page.reload();
	await expect(page.getByTestId('rename-project')).toHaveValue('Weekend walks');
	await expect(page.getByTestId('blank-page')).toHaveCount(0);
	const url = page.url();

	await page.getByRole('button', { name: 'Share project' }).click();
	const dialog = page.getByRole('dialog', { name: 'Sign in to share this' });
	await expect(dialog).toContainText('this project is only in this browser');
	await dialog.getByRole('link', { name: 'Sign in' }).click();
	await expect(page.getByTestId('drafts-will-move')).toContainText('“Weekend walks” moves to your account');
	await signIn(page);

	await expect(page).toHaveURL(url);
	await expect(page.getByTestId('rename-project')).toHaveValue('Weekend walks');
	await page.goto('/#/app');
	await page.reload();
	await expect(page.locator('.project-card__name')).toHaveText(['Weekend walks']);
	await expect(page.getByTestId('drafts-notice')).toHaveCount(0);
	expect(server.imports).toBe(1);
	expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('bareframe.draft.')))).toEqual([]);
});

test('link two pages and play the prototype', async ({ page }) => {
	await withApi(page);
	await startProject(page);
	await page.getByTestId('view-journey').click();
	await page.getByTestId('place-page').first().click();
	// The camera is still settling on a phone; the keyboard reaches the button wherever it is.
	await page.getByTestId('flow-map-card-add').first().focus();
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Blank page' }).click();
	await expect(page.getByTestId('flow-map-card-hit')).toHaveCount(2);

	// Both pages and the link between them are still there after a reload.
	await page.reload();
	await page.getByTestId('view-journey').click();
	await expect(page.getByTestId('flow-map-card-hit')).toHaveCount(2);
	await page.getByTestId('flow-mode-prototype').click();
	await expect(page.getByTestId('prototype-player')).toBeVisible();
	await expect(page.getByTestId('proto-map-toggle')).toBeVisible();
	// Sharing from here would need an account too.
	await expect(page.getByRole('button', { name: /share/i }).and(page.locator('.proto__btn'))).toHaveCount(0);
});

test('the AI check says why it needs an account', async ({ page }) => {
	await withApi(page);
	await startProject(page);
	const check = page.getByTestId('open-check');
	await check.click();
	await expect(page.getByRole('dialog', { name: 'Sign in to check this' })).toBeVisible();
	// Measure contrast at full opacity, once the dialog has faded in.
	await page.waitForTimeout(700);
	const { violations } = await new AxeBuilder({ page }).include('[data-testid="sign-in-for"]').analyze();
	expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.failureSummary}`)).toEqual([]);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(check).toBeFocused();
});

test('says so when the browser will not store the work, and the page still works', async ({ page }) => {
	await page.addInitScript(() => {
		const set = Storage.prototype.setItem;
		Storage.prototype.setItem = function (key, value) {
			if (key.startsWith('bareframe.draft.')) throw new DOMException('full', 'QuotaExceededError');
			return set.call(this, key, value);
		};
	});
	const server = await withApi(page);
	await page.goto('/#/app');
	await page.getByTestId('new-project').click();
	await page.getByTestId('project-name').fill('Dog walks');
	await page.getByTestId('save-project-name').click();
	await expect(page.getByTestId('save-state')).toContainText('Not saved');
	await rename(page, 'Kept');

	// Signing in without leaving the page still keeps it.
	await page.getByRole('link', { name: 'Sign in' }).first().click();
	await signIn(page);
	await expect.poll(() => [...server.projects.values()].map((p) => p.document.project.name)).toEqual(['Kept']);
});

test('a project that could not move stays, and can be tried again', async ({ page }) => {
	const server = await withApi(page);
	await startProject(page);
	server.signedIn = true;
	server.failImports = true;
	await page.goto('/#/app');
	await page.reload();
	await expect(page.getByTestId('drafts-notice')).toContainText('One project is only in this browser.');
	await expect(page.locator('.project-card__name')).toHaveText(['Dog walks']);

	server.failImports = false;
	await page.getByRole('button', { name: 'Move to my account' }).click();
	await expect(page.getByTestId('drafts-notice')).toHaveCount(0);
	await expect(page.locator('.project-card__name')).toHaveText(['Dog walks']);
	expect(server.projects.size).toBe(1);
});

test('signing in from one tab moves the project another tab has open', async ({ page }) => {
	const server = await withApi(page);
	await startProject(page);
	const url = page.url();
	const other = await page.context().newPage();
	await other.goto('/#/sign-in?next=/app');
	await signIn(other);
	await expect(other.locator('.project-card__name')).toHaveText(['Dog walks']);
	await expect(page.getByText('Saved in this browser')).toHaveCount(0);
	await expect(page).toHaveURL(url);
	await expect(page.getByTestId('rename-project')).toHaveValue('Dog walks');
	expect(server.imports).toBe(1);
});

test('someone else’s project address asks you to sign in', async ({ page }) => {
	await withApi(page);
	await page.goto('/#/app/project/3f1f6f0e-8f8e-4c59-9f3a-2f6f0e8f8e4c');
	await expect(page.getByTestId('project-needs-sign-in')).toContainText('Sign in to open this project');
	await expect(page.getByTestId('page-canvas')).toHaveCount(0);
});
