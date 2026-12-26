import { test as plainTest, type Locator, type Page, type Route } from '@playwright/test';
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

/** Finds a block by name, as people do when they don't know which group it's in. */
async function addBlock(page: Page, name: string) {
	await showPanel(page, 'add');
	const palette = page.getByTestId('palette');
	await palette.getByLabel('Find a block').fill(name);
	await palette.getByRole('button', { name, exact: true }).click();
	await palette.getByLabel('Find a block').fill('');
}
const group = (page: Page, name: string) => page.getByTestId('palette').locator(`[data-group="${name}"]`);
const canvas = (page: Page) => page.getByTestId('page-canvas').getByTestId('page-view');
const device = (page: Page, name: RegExp) => page.getByTestId('device-viewport-switch').getByRole('button', { name });

/** Small windows show one side panel at a time; where both fit there is nothing to open. */
async function showPanel(page: Page, name: 'add' | 'settings') {
	const tab = page.getByTestId(`panel-${name}`);
	if ((await tab.isVisible()) && (await tab.getAttribute('aria-expanded')) === 'false') await tab.click();
}

async function newPage(page: Page, name: string) {
	await showPanel(page, 'add');
	await page.getByTestId('new-page').click();
	await page.getByLabel('Name', { exact: true }).fill(name);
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
	// Every project needs a name.
	await page.getByTestId('save-project-name').click();
	await expect(page.getByRole('alert')).toHaveText('Give the project a name.');
	await page.getByTestId('project-name').fill('Walks');
	await page.getByTestId('save-project-name').click();
	await expect(page).toHaveURL(new RegExp(`/app/project/${PROJECT_ID}`));
	await expect(page.getByTestId('page-canvas')).toBeVisible({ timeout: 30_000 });
});

test('rename a project by typing over its name', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	const name = page.getByTestId('rename-project');
	await expect(name).toHaveValue('Walks');
	await name.fill('Weekend walks');
	await name.press('Enter');
	await expect.poll(() => server.document.project.name).toBe('Weekend walks');

	// A blank name, or Escape, leaves it alone.
	await name.fill('  ');
	await name.press('Enter');
	await expect(name).toHaveValue('Weekend walks');
	await name.fill('Oops');
	await name.press('Escape');
	await expect(name).toHaveValue('Weekend walks');

	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(name).toHaveValue('Walks');
});

test('rename a project from the list', async ({ page }) => {
	await mockServer(page);
	let renamed = '';
	await page.route('**/api/projects', (route) =>
		route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ projects: [{ id: PROJECT_ID, name: 'Untitled project', version: 1, updatedAt: '2026-01-01T00:00:00Z' }] }) }),
	);
	await page.route(`**/api/projects/${PROJECT_ID}`, (route) => {
		if (route.request().method() !== 'PATCH') return route.fallback();
		renamed = (route.request().postDataJSON() as { name: string }).name;
		return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ name: renamed, version: 2 }) });
	});
	await page.goto('/#/app');
	await page.getByTestId(`project-menu-${PROJECT_ID}`).click();
	await page.getByRole('menuitem', { name: 'Rename' }).click();
	await page.getByTestId('project-name').fill('Walks');
	await page.getByTestId('save-project-name').click();
	await expect(page.locator('.project-card__name')).toHaveText('Walks');
	expect(renamed).toBe('Walks');
	await expect(page).toHaveURL(/#\/app$/);
});

test('blocks sit in groups that open, close and stay that way', async ({ page }) => {
	await mockServer(page);
	await open(page);
	await expect(group(page, 'Basics')).toHaveAttribute('open', '');
	const nav = group(page, 'Navigation bars');
	await expect(nav).not.toHaveAttribute('open', '');
	await nav.locator('summary').focus();
	await page.keyboard.press('Enter');
	await expect(nav.getByRole('button', { name: 'Left side menu' })).toBeVisible();
	await page.reload();
	await expect(nav).toHaveAttribute('open', '', { timeout: 30_000 });
	await nav.locator('summary').click();
	await expect(nav.getByRole('button')).toHaveCount(0);
});

test('a whole page fills an empty page, then adds new ones', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await page.getByTestId('blank-page').getByRole('button', { name: 'Dashboard' }).click();
	await expect(canvas(page).getByRole('heading', { name: 'Good morning, Ava' })).toBeVisible();
	await expect(page.getByTestId('page-item')).toHaveCount(1);

	// The side menu folds into one button on a phone.
	await device(page, /Desktop/).click();
	await expect(canvas(page).getByText('Reports')).toBeVisible();
	await device(page, /Mobile/).click();
	await expect(canvas(page).getByText('Reports')).toHaveCount(0);
	await expect(canvas(page).getByText('Menu')).toBeVisible();

	await group(page, 'Whole pages').locator('summary').click();
	await group(page, 'Whole pages').getByRole('button', { name: 'Forgot password' }).click();
	await expect(canvas(page).getByRole('heading', { name: 'Forgot your password?' })).toBeVisible();
	await expect(page.getByTestId('page-item')).toHaveCount(2);
	await expect.poll(() => server.document.project.pages.length).toBe(2);
	expect(JSON.stringify(server.document.project.pages[0])).toContain('Good morning, Ava');
});

test('a theme changes every page', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await addBlock(page, 'Button');
	await page.getByTestId('open-themes').click();
	await page.getByRole('button', { name: 'Noir' }).click();
	const primary = canvas(page).locator('.bf-btn--primary');
	await expect(primary).toHaveCSS('background-color', 'rgb(245, 158, 11)');
	await expect.poll(() => server.document.project.defaultThemeId).toBe('noir');
	await page.keyboard.press('Escape');
	await expect(page.getByRole('group', { name: 'Theme' })).toHaveCount(0);
	await page.getByTestId('view-journey').click();
	await page.getByTestId('place-page').first().click();
	await expect(page.locator('.flow-map-card .bf-btn--primary')).toHaveCSS('background-color', 'rgb(245, 158, 11)');
});

test('the page keeps still when it only just fits the window', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Phones have no scroll bars that take up room');
	await page.setViewportSize({ width: 1440, height: 700 });
	await mockServer(page);
	await open(page);
	await device(page, /Desktop/).click();
	// The scroll bar used to come and go, resizing the page each time. Mac hides scroll bars, so show one.
	await page.addStyleTag({ content: '::-webkit-scrollbar{width:15px;height:15px}' });
	for (let height = 600; height <= 1000; height += 25) {
		await page.setViewportSize({ width: 1440, height });
		const widths = await page.evaluate(async () => {
			const pane = document.querySelector('.page-designer__pane')!;
			const seen = new Set<number>();
			await new Promise((r) => setTimeout(r, 80));
			for (let i = 0; i < 8; i++) {
				await new Promise((r) => requestAnimationFrame(r));
				seen.add(pane.clientWidth);
			}
			return [...seen];
		});
		expect(widths, `window ${height}px high`).toHaveLength(1);
	}
});

test('design a page from Bareframe components, edit it, and it saves', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await addBlock(page, 'Heading');
	await showPanel(page, 'settings');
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

/** Drags with the real mouse, a step at a time, as the browser only starts a drag after some movement. */
async function dragTo(page: Page, from: Locator, to: { x: number; y: number }) {
	const box = (await from.boundingBox())!;
	const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	await page.mouse.move(at.x + 8, at.y + 8);
	await page.mouse.move(to.x - 4, to.y, { steps: 5 });
	await page.mouse.move(to.x, to.y);
	await page.mouse.up();
}
const paletteBlock = (page: Page, name: string) => page.getByTestId('palette').getByRole('button', { name, exact: true });
const columnsOf = (blocks: Locator) => blocks.evaluateAll((els) => (els as HTMLElement[]).map((el) => el.style.gridColumn.replace(/^auto \/ /, '')));

test('new pictures and text start as placeholders', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await addBlock(page, 'Picture');
	const picture = canvas(page).locator('.page-view__image');
	await expect(picture).toHaveAccessibleName('Picture');
	await showPanel(page, 'settings');
	const settings = page.getByTestId('block-inspector');
	await settings.getByLabel('Shape').selectOption('Square');
	await settings.getByLabel('What it shows').fill('A walker on a ridge');
	await expect(picture).toHaveAccessibleName('A walker on a ridge');
	const box = (await picture.boundingBox())!;
	expect(Math.abs(box.width - box.height)).toBeLessThan(1);

	await addBlock(page, 'Text');
	await expect(canvas(page).getByText(/^Lorem ipsum/)).toBeVisible();
	await showPanel(page, 'settings');
	await settings.getByRole('button', { name: 'Short' }).click();
	await expect(canvas(page).getByText('Lorem ipsum dolor sit amet', { exact: true })).toBeVisible();
	await expect.poll(() => JSON.stringify(server.document)).toContain('"shape":"square"');
});

test('drop a block beside another, then drag its edge to resize it', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Dragging is a mouse interaction; phones use the Width setting, covered below');
	const server = await mockServer(page);
	await open(page);
	await device(page, /Desktop/).click();
	await addBlock(page, 'Text');
	const words = (await canvas(page).locator('.page-node--text').boundingBox())!;
	await dragTo(page, paletteBlock(page, 'Picture'), { x: words.x + words.width - 15, y: words.y + words.height / 2 });
	const pair = canvas(page).locator('.page-node--grid > .page-node');
	await expect(pair).toHaveCount(2);
	expect(await columnsOf(pair)).toEqual(['span 6', 'span 6']);

	// A third one shares the line.
	const picture = (await canvas(page).locator('.page-node--image').boundingBox())!;
	await dragTo(page, paletteBlock(page, 'Picture'), { x: picture.x + picture.width - 15, y: picture.y + picture.height / 2 });
	await expect(pair).toHaveCount(3);
	expect(await columnsOf(pair)).toEqual(['span 4', 'span 4', 'span 4']);

	const handle = (await page.getByTestId('resize-block').boundingBox())!;
	const column = ((await pair.nth(2).boundingBox())!.width + 5) / 4;
	await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
	await page.mouse.down();
	await page.mouse.move(handle.x + handle.width / 2 - 2 * column, handle.y + 10, { steps: 6 });
	await page.mouse.up();
	await expect.poll(() => columnsOf(pair)).toEqual(['span 4', 'span 4', 'span 2']);

	// The whole drag is one step back.
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect.poll(() => columnsOf(pair)).toEqual(['span 4', 'span 4', 'span 4']);
	await expect.poll(() => JSON.stringify(server.document)).toContain('"columns":12');
});

test('drop a block on any column of an empty grid', async ({ page, isMobile }) => {
	test.skip(isMobile, 'Dragging is a mouse interaction; phones use the Starts at setting, covered below');
	await mockServer(page);
	await open(page);
	await device(page, /Desktop/).click();
	await addBlock(page, 'Grid');
	const grid = canvas(page).locator('.page-node--grid');
	const box = (await grid.boundingBox())!;
	await dragTo(page, paletteBlock(page, 'Heading'), { x: box.x + box.width * 0.55, y: box.y + box.height / 2 });
	const heading = grid.locator('.page-node--text');
	await expect(heading).toHaveCount(1);
	expect(await columnsOf(heading)).toEqual(['7 / span 4']);
	const left = (await heading.boundingBox())!.x;
	expect(Math.abs(left - (box.x + box.width / 2))).toBeLessThan(8);
});

test('widths and the project\'s own grid can be set without dragging', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await device(page, /Desktop/).click();
	await addBlock(page, 'Picture');
	await showPanel(page, 'settings');
	const settings = page.getByTestId('block-inspector');
	await settings.getByTestId('block-width').fill('6');
	const picture = canvas(page).locator('.page-node--grid > .page-node--image');
	await expect.poll(() => columnsOf(picture)).toEqual(['span 6']);
	await settings.getByLabel('Starts at').selectOption({ label: 'Column 4' });
	await expect.poll(() => columnsOf(picture)).toEqual(['4 / span 6']);

	await page.getByTestId('page-canvas').focus();
	await page.keyboard.press('Escape');
	await settings.getByLabel('Columns', { exact: true }).fill('6');
	await expect.poll(() => server.document.project.grid?.columns).toBe(6);
	await expect.poll(() => columnsOf(picture)).toEqual(['3 / span 3']);
	await expect(page.getByTestId('grid-lines')).toHaveCount(0);
	await settings.getByLabel('Always show the columns').check();
	await expect(page.getByTestId('grid-lines').first().locator('i')).toHaveCount(6);

	// One column on a phone, whatever was set.
	await device(page, /Mobile/).click();
	await expect(picture).toHaveCount(0);
	await expect(canvas(page).locator('.page-node--image')).toBeVisible();
});

test('small windows show one side panel at a time and cut nothing off', async ({ page }) => {
	await mockServer(page);
	await open(page);
	for (const [width, height] of [[1040, 800], [837, 980], [390, 844], [320, 640]] as const) {
		await page.setViewportSize({ width, height });
		await page.reload();
		await expect(page.getByTestId('view-design')).toBeVisible({ timeout: 30_000 });
		const side = page.locator('.workspace-side');
		const settings = page.locator('.workspace-inspector');
		for (const view of ['design', 'journey']) {
			await page.getByTestId(`view-${view}`).click();
			const where = `${view} at ${width}px`;
			await showPanel(page, 'add');
			await expect(side, where).toBeVisible();
			await expect(settings, where).toBeHidden();
			const cut = await page.evaluate(() => {
				const off = [...document.querySelectorAll('.flow-map-toolbar button, .panel-tabs button, .workspace-side button')]
					.filter((el) => el.getClientRects().length)
					.filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5 || el.scrollWidth > el.clientWidth + 1);
				return { names: off.map((el) => el.textContent || el.getAttribute('aria-label')), page: document.documentElement.scrollWidth - innerWidth };
			});
			expect(cut, where).toEqual({ names: [], page: 0 });
			await page.getByTestId('panel-settings').click();
			await expect(settings, where).toBeVisible();
			await expect(side, where).toBeHidden();
			await page.getByTestId('panel-settings').click();
			await expect(settings, where).toBeHidden();
			await expect(page.getByTestId('panel-settings')).toHaveAttribute('aria-expanded', 'false');
		}
	}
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

test('give a button a rule, and the prototype follows it', async ({ page }) => {
	const server = await mockServer(page);
	await open(page);
	await addBlock(page, 'Field');
	await showPanel(page, 'settings');
	await page.getByTestId('field-example').fill('someone@example.net');
	await addBlock(page, 'Button');
	await newPage(page, 'Account');
	await newPage(page, 'Sign in');

	await page.getByTestId('page-item').first().click();
	await canvas(page).locator('.page-node--button').click();
	await showPanel(page, 'settings');
	await page.getByTestId('block-link').selectOption({ label: 'Sign in' });
	await page.getByTestId('add-rule').click();
	const rule = page.getByTestId('block-rule');
	await expect(rule.getByRole('combobox', { name: 'Question' })).toHaveValue('Signed in?');
	await rule.getByRole('combobox', { name: 'Question' }).fill('Been here before?');
	await expect.poll(() => server.document.project.connectors.map((c) => c.when)).toEqual([undefined, { question: 'Been here before?', answer: 'Yes' }]);

	await page.getByTestId('view-journey').click();
	await page.getByTestId('flow-mode-prototype').click();
	const player = page.getByTestId('prototype-player');
	const screen = player.getByTestId('proto-screen');
	await screen.getByRole('textbox').click();
	await expect(screen.getByRole('textbox')).toHaveValue('someone@example.net');
	await screen.getByRole('button', { name: 'Continue' }).click();
	await player.getByTestId('proto-ask').getByRole('button', { name: 'Yes' }).click();
	await expect(player.getByText(/Account · step 2/)).toBeVisible();

	// The other answer goes the usual way.
	await player.getByRole('button', { name: 'Back', exact: true }).click();
	await screen.getByRole('button', { name: 'Continue' }).click();
	await player.getByTestId('proto-ask').getByRole('button', { name: 'No' }).click();
	await expect(player.getByText(/Sign in · step 2/)).toBeVisible();

	// Details changed here are the project's, so they're saved with it.
	await player.getByRole('button', { name: 'Back', exact: true }).click();
	await player.getByRole('button', { name: 'Example details' }).click();
	await player.getByTestId('proto-sample').getByLabel('Full name').fill('Kim Lee');
	await expect.poll(() => server.document.project.sample).toEqual({ name: 'Kim Lee' });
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
