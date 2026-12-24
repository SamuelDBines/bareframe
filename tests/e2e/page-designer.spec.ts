import { test as plainTest, type Page, type Route } from '@playwright/test';
import { createEmptyProjectDocument, defaultNewId, type ProjectDocument } from '../../packages/designer-core/dist/index.js';
import { expect, test } from './fixtures';

const PROJECT_ID = 'p-designer';

type Server = { document: ProjectDocument; version: number; saves: number; failSaves: boolean; ai: boolean };

/** A signed-in account with one project, held in memory so saves can be checked. */
async function mockServer(page: Page, options: Partial<Server> = {}): Promise<Server> {
	const server: Server = {
		document: createEmptyProjectDocument(PROJECT_ID, 'Walks', 'light', { newId: defaultNewId }),
		version: 1,
		saves: 0,
		failSaves: false,
		ai: true,
		...options,
	};
	await page.route('**/api/**', async (route: Route) => {
		const req = route.request();
		const p = new URL(req.url()).pathname;
		const json = (body: unknown, status = 200) =>
			route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
		if (p.endsWith('/api/healthz')) return route.fulfill({ status: 200, body: 'ok' });
		if (p.endsWith('/api/me')) {
			return json({ user: { id: 1, login: 't', name: 'T', avatarUrl: null, email: null }, features: { ai: server.ai, llm: false } });
		}
		if (p === '/api/projects') {
			if (req.method() === 'POST') return json({ id: PROJECT_ID, name: 'Walks', version: server.version, document: server.document }, 201);
			return json({ projects: [] });
		}
		if (p.endsWith('/document') && req.method() === 'PUT') {
			if (server.failSaves) return json({ error: 'unavailable' }, 503);
			server.document = (req.postDataJSON() as { document: ProjectDocument }).document;
			server.version += 1;
			server.saves += 1;
			return json({ version: server.version });
		}
		if (p === `/api/projects/${PROJECT_ID}`) {
			return json({ id: PROJECT_ID, name: 'Walks', version: server.version, document: server.document });
		}
		if (p.endsWith('/screen-designs')) return json({ designs: [] });
		if (p.endsWith('/reviews')) {
			return req.method() === 'POST' ? json({ runId: 'r1', status: 'queued' }, 202) : json({ runs: [] });
		}
		if (p.endsWith('/reviews/r1')) {
			return json({
				id: 'r1',
				status: 'completed',
				issues: [
					{
						id: 'i1',
						category: 'ux_problem',
						severity: 'major',
						title: 'Two buttons say Continue',
						explanation: 'It is not clear which one goes on.',
						fix: 'Rename the second one.',
						pageId: server.document.project.pages[0]!.id,
						status: 'open',
					},
				],
			});
		}
		if (p.endsWith('/events')) return route.fulfill({ status: 204, body: '' });
		return json({ error: 'not_found' }, 404);
	});
	return server;
}

async function open(page: Page) {
	await page.goto(`/#/app/project/${PROJECT_ID}`);
	await expect(page.getByTestId('page-canvas')).toBeVisible({ timeout: 30_000 });
}

const addBlock = (page: Page, name: string) => page.getByTestId('palette').getByRole('button', { name, exact: true }).click();
const canvas = (page: Page) => page.getByTestId('page-canvas').getByTestId('page-view');
const device = (page: Page, name: RegExp) => page.getByTestId('device-viewport-switch').getByRole('button', { name });

async function newPage(page: Page, name: string) {
	await page.getByTestId('new-page').click();
	await page.getByLabel('Name').fill(name);
	await page.getByTestId('create-page').click();
	await expect(page.getByTestId('page-item').filter({ hasText: name })).toBeVisible();
}

const cardBoxes = (page: Page) =>
	page.locator('.flow-map-card').evaluateAll((cards) =>
		(cards as HTMLElement[])
			.map((c) => ({ x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }))
			.sort((a, b) => a.x - b.x || a.y - b.y),
	);

test('starting a project takes just a name', async ({ page }) => {
	await mockServer(page);
	await page.goto('/#/app');
	await page.getByTestId('new-project').click();
	await page.getByTestId('project-name').fill('Walks');
	await page.getByTestId('create-project').click();
	await expect(page).toHaveURL(new RegExp(`/app/project/${PROJECT_ID}`));
	await expect(page.getByTestId('page-canvas')).toBeVisible({ timeout: 30_000 });
});

test('design a page from Bareframe components, edit it, and it saves', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await addBlock(page, 'Heading');
	await page.getByTestId('block-inspector').getByRole('textbox').first().fill('Find a walk');
	await expect(canvas(page).getByRole('heading', { name: 'Find a walk' })).toBeVisible();

	await addBlock(page, 'Button');
	await expect(canvas(page).locator('.bf-btn', { hasText: 'Continue' })).toBeVisible();

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(canvas(page).locator('.bf-btn')).toHaveCount(0);
	await page.getByRole('button', { name: 'Redo' }).click();
	await expect(canvas(page).locator('.bf-btn')).toHaveCount(1);

	await expect.poll(() => JSON.stringify(server.document)).toContain('"definitionId":"button"');
	expect(JSON.stringify(server.document)).toContain('Find a walk');

	await page.reload();
	await expect(canvas(page).getByRole('heading', { name: 'Find a walk' })).toBeVisible({ timeout: 30_000 });
});

// Not the shared fixture: the failed saves here log console errors on purpose.
plainTest('says when work has not been saved', async ({ page }) => {
	const server = await mockServer(page, { failSaves: true });
	await open(page);
	await addBlock(page, 'Text');
	await expect(page.getByTestId('save-state')).toContainText(/not saved|couldn.t save/i, { timeout: 15_000 });
	expect(server.saves).toBe(0);
});

test('the same page lays out for desktop, tablet and mobile', async ({ page }) => {
	await mockServer(page);
	await open(page);
	await addBlock(page, 'Three cards');
	const tops = () => canvas(page).locator('.bf-card').evaluateAll((cards) => new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top))).size);

	await device(page, /Desktop/).click();
	await expect(page.getByTestId('page-canvas')).toHaveAttribute('data-device', 'desktop');
	await expect.poll(tops).toBe(1);
	await device(page, /Tablet/).click();
	await expect.poll(tops).toBe(1);
	await device(page, /Mobile/).click();
	await expect.poll(tops).toBe(3);
});

test('drag a page onto the journey', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Dragging is a mouse interaction; phones use the Add button, covered below');
	const server = await mockServer(page);
	await open(page);
	await addBlock(page, 'Heading');
	await page.getByTestId('view-journey').click();
	await expect(page.locator('.flow-map-card')).toHaveCount(0);
	await page.getByTestId('page-item').first().dragTo(page.getByTestId('flow-map-viewport'));
	await expect(page.locator('.flow-map-card')).toHaveCount(1);
	await expect(page.locator('.flow-map-card').getByTestId('page-view')).toBeVisible();
	await expect.poll(() => server.document.project.frames.length).toBe(1);
});

test('link pages into a journey and click through it', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await addBlock(page, 'Button');
	await newPage(page, 'Results');
	await addBlock(page, 'Heading');

	// Point the first page's button at the second page; that puts both on the journey.
	await page.getByTestId('page-item').first().click();
	await canvas(page).locator('.page-node--button').click();
	await page.getByTestId('block-link').selectOption({ label: 'Results' });
	await page.getByTestId('view-journey').click();
	await expect(page.locator('.flow-map-card')).toHaveCount(2);
	await expect.poll(() => server.document.project.connectors.length).toBe(1);

	await page.getByTestId('flow-mode-prototype').click();
	const player = page.getByTestId('prototype-player');
	await player.getByTestId('page-view').locator('.bf-btn', { hasText: 'Continue' }).click();
	await expect(player.getByText(/Results · step 2/)).toBeVisible();
});

test('the + on a page adds the next one, linked and clear of the others', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await page.getByTestId('view-journey').click();
	await page.getByTestId('place-page').first().click();
	await expect(page.locator('.flow-map-card')).toHaveCount(1);
	// The camera is still settling on a phone; the keyboard reaches the button wherever it is.
	for (const count of [2, 3]) {
		const add = page.getByTestId('flow-map-card-add').first();
		await add.focus();
		await page.keyboard.press('Enter');
		await page.getByRole('button', { name: 'Blank page' }).click();
		await expect(page.locator('.flow-map-card')).toHaveCount(count);
	}
	await expect.poll(() => server.document.project.connectors.length).toBe(2);

	for (const size of [/Mobile/, /Desktop/]) {
		await device(page, size).click();
		await page.waitForTimeout(100);
		const boxes = await cardBoxes(page);
		for (const [i, a] of boxes.entries()) {
			for (const b of boxes.slice(i + 1)) {
				expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
			}
		}
	}
	const [desktop] = await cardBoxes(page);
	expect(desktop!.w).toBeGreaterThan(desktop!.h);
});

test('panning and selecting never rebuild the page pictures', async ({ page }) => {
	await mockServer(page);
	await open(page);
	await addBlock(page, 'Hero');
	await page.getByTestId('view-journey').click();
	await page.getByTestId('place-page').first().click();
	await expect(page.locator('.flow-map-card').getByTestId('page-view')).toBeVisible();
	await page.waitForTimeout(700);
	const result = await page.evaluate(async () => {
		const world = document.querySelector<HTMLElement>('.flow-map-world')!;
		const card = document.querySelector('.flow-map-card .page-view')!;
		let changes = 0;
		new MutationObserver((m) => (changes += m.length)).observe(card, { subtree: true, childList: true });
		const before = world.style.transform;
		for (let i = 0; i < 12; i++) {
			document.querySelector('.flow-map-grid')!.dispatchEvent(new WheelEvent('wheel', { deltaX: 12, deltaY: 6, bubbles: true, cancelable: true }));
			await new Promise((r) => setTimeout(r, 20));
		}
		document.querySelector<HTMLElement>('.flow-map-card__hit')!.click();
		await new Promise((r) => setTimeout(r, 400));
		return { moved: world.style.transform !== before, changes, same: card.isConnected };
	});
	expect(result).toEqual({ moved: true, changes: 0, same: true });
});

test('removing a page from the journey keeps the page', async ({ page }) => {
	await mockServer(page);
	await open(page);
	await page.getByTestId('view-journey').click();
	await page.getByTestId('place-page').first().click();
	await page.getByTestId('flow-map-card-hit').first().focus();
	await page.keyboard.press('Shift+F10');
	await page.getByRole('menuitem', { name: 'Remove from journey' }).click();
	await expect(page.locator('.flow-map-card')).toHaveCount(0);
	await expect(page.getByTestId('page-item')).toHaveCount(1);
});

test('the AI check lists what is confusing and opens the page', async ({ page }) => {
	await mockServer(page);
	await open(page);
	await addBlock(page, 'Button');
	await page.getByTestId('open-check').click();
	await page.getByTestId('run-review').click();
	const finding = page.getByTestId('review-finding');
	await expect(finding).toContainText('Two buttons say Continue');
	await finding.getByRole('button', { name: 'Mark as done' }).click();
	await expect(finding).toHaveClass(/is-done/);
});

test('without a Claude key the check points to your own AI, and shows what it saved', async ({ page }) => {
	await mockServer(page, { ai: false });
	await page.route(`**/api/projects/${PROJECT_ID}/reviews`, (route) =>
		route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ runs: [{ id: 'r1', status: 'completed' }] }) }),
	);
	await open(page);
	await page.getByTestId('open-check').click();
	await expect(page.getByTestId('run-review')).toHaveCount(0);
	await expect(page.getByTestId('check-panel').getByRole('link', { name: 'connect it' })).toBeVisible();
	await expect(page.getByTestId('review-finding')).toContainText('Two buttons say Continue');
});

test('nothing runs off the side of a phone', async ({ page, isMobile }) => {
	test.skip(!isMobile, 'Phone layout only');
	await mockServer(page);
	const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
	await page.goto('/#/');
	await expect(page.getByTestId('page-demo')).toBeVisible();
	expect(await fits()).toBe(true);
	await open(page);
	expect(await fits()).toBe(true);
	await page.getByTestId('view-journey').click();
	expect(await fits()).toBe(true);
});
