import { expect, test, type Page, type Route } from '@playwright/test';
import {
	applyFlowSpec,
	platformForDevices,
	createEmptyProjectDocument,
	designToNodes,
	repairDesignSpec,
	flowSpecFromDocument,
	repairFlowSpec,
	type ProjectDocument,
} from '../../packages/designer-core/dist/index.js';

/**
 * "Describe your product" → flow map, against a mocked API whose flow endpoint uses the real
 * designer-core repair and apply functions, so the canvas renders what the server would save.
 */

const PROJECT_ID = 'p-describe';
let idSeq = 0;
const newId = (prefix: string) => `${prefix}-e2e-${++idSeq}`;

const AI_FLOW = {
	screens: [
		{ id: 'welcome', name: 'Welcome', purpose: 'Introduce the app', keyContent: ['Get started'], states: ['default'] },
		{ id: 'sign-up', name: 'Sign up', purpose: 'Create an account', keyContent: ['Email'], states: ['loading', 'error'] },
		{ id: 'home', name: 'Home', purpose: 'Today’s habits', keyContent: ['Habit list'], states: ['empty'] },
		{ id: 'habit', name: 'Habit detail', purpose: 'Edit a habit', keyContent: ['Name'], states: ['default'] },
	],
	connections: [
		{ from: 'welcome', to: 'sign-up', trigger: 'Get started' },
		{ from: 'sign-up', to: 'home', trigger: 'Create account' },
		{ from: 'home', to: 'habit', trigger: 'Open habit' },
	],
};

type MockOptions = {
	refineStatus?: number;
	generateDelayMs?: number;
	designDelayMs?: number;
	/** Screen designs allowed before the mock answers 429 (free plan: 3). */
	designAllowance?: number;
	/** `features.llm` from /api/me; defaults to true. */
	llm?: boolean;
	/** Simulate an autosave landing while the first screen is being designed. */
	saveDuringFirstDesign?: boolean;
};

const DESIGN_PRESET: Record<string, { id: string; width: number; height: number }> = {
	phone: { id: 'mobile', width: 390, height: 844 },
	tablet: { id: 'tablet', width: 768, height: 1024 },
	desktop: { id: 'desktop-1440', width: 1440, height: 900 },
};

async function mockApi(page: Page, options: MockOptions = {}) {
	let version = 1;
	let document: ProjectDocument = createEmptyProjectDocument(PROJECT_ID, 'Habitual', 'light', { newId });
	document.project.pages = [];
	const generateBodies: Record<string, unknown>[] = [];
	let conflicts = 0;
	const designCalls: { pageId: string; device: string }[] = [];
	let reviewsStarted = 0;

	await page.route('**/api/**', async (route: Route) => {
		const req = route.request();
		const p = new URL(req.url()).pathname;
		const json = (body: unknown, status = 200) =>
			route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
		if (p.endsWith('/api/healthz')) return route.fulfill({ status: 200, body: 'ok' });
		if (p.endsWith('/api/me')) {
			return json({
				user: { id: 1, login: 'tester', name: 'Tester', avatarUrl: null, email: 't@example.com' },
				features: { ai: true, llm: options.llm ?? true },
			});
		}
		if (p.endsWith('/api/plan')) return json({ tier: 'free', limits: {}, usage: {} });
		if (p.endsWith('/api/billing/config')) return json({ stripeEnabled: false });
		if (p.endsWith(`/api/projects/${PROJECT_ID}/reviews`) && req.method() === 'POST') {
			reviewsStarted += 1;
			return json({ runId: 'run-1', status: 'queued' }, 202);
		}
		if (p.endsWith(`/api/projects/${PROJECT_ID}/reviews/run-1`)) {
			const first = document.project.frames[0];
			return json({
				id: 'run-1',
				status: 'completed',
				summary: {},
				issues: [
					{
						id: 'iss-1',
						category: 'missing_state',
						severity: 'major',
						title: 'Sign up has no password rules',
						explanation: 'People find out the rules only after an error.',
						fix: 'Show the rules under the field.',
						frameId: first?.id,
						status: 'open',
					},
				],
			});
		}
		if (p.endsWith(`/api/projects/${PROJECT_ID}/reviews`)) return json({ runs: [] });
		const designMatch = /\/api\/projects\/[^/]+\/screens\/([^/]+)\/design$/.exec(p);
		if (designMatch) {
			const pageId = decodeURIComponent(designMatch[1]!);
			const body = req.postDataJSON() as { baseVersion: number; device: string };
			designCalls.push({ pageId, device: body.device });
			if (options.designDelayMs) await new Promise((r) => setTimeout(r, options.designDelayMs));
			if (options.saveDuringFirstDesign && designCalls.length === 1) version += 1;
			if (designCalls.length > (options.designAllowance ?? 99)) {
				return json(
					{ error: 'screen_design_limit', message: "The free plan includes 3 screen designs a month, and you've used them all. Upgrade to Bareframe Pro for more." },
					429,
				);
			}
			if (body.baseVersion !== version) return json({ error: 'Version conflict', currentVersion: version }, 409);
			const pageIndex = document.project.pages.findIndex((pg) => pg.id === pageId);
			const page = document.project.pages[pageIndex]!;
			const actions = document.project.connectors
				.filter((c) => document.project.frames.some((f) => f.id === c.fromFrameId && f.pageId === pageId))
				.map((c) => ({ type: 'button', props: { label: c.label ?? 'Next', variant: 'primary' } }));
			const { spec } = repairDesignSpec({
				states: {
					default: {
						type: 'stack',
						padding: 24,
						children: [{ type: 'heading', level: 1, text: page.name }, { type: 'text', text: page.brief?.purpose ?? '' }, ...actions],
					},
				},
			});
			document = structuredClone(document);
			document.project.pages[pageIndex] = designToNodes(page, spec.states.default, newId);
			const preset = DESIGN_PRESET[body.device]!;
			for (const f of document.project.frames) {
				if (f.pageId === pageId) Object.assign(f, { devicePresetId: preset.id, width: preset.width, height: preset.height });
			}
			version += 1;
			return json({ version, document, design: { device: body.device, states: ['default'], repairs: [] } });
		}
		if (p.endsWith(`/api/projects/${PROJECT_ID}/document`) && req.method() === 'PUT') {
			const body = req.postDataJSON() as { document: ProjectDocument; baseVersion: number };
			if (body.baseVersion !== version) {
				conflicts += 1;
				return json({ error: 'Version conflict', currentVersion: version }, 409);
			}
			document = body.document;
			version += 1;
			return json({ version });
		}
		if (p.endsWith(`/api/projects/${PROJECT_ID}/flow/generate`)) {
			const body = req.postDataJSON() as {
				baseVersion: number;
				description?: string;
				platforms?: ('mobile' | 'tablet' | 'desktop')[];
				instruction?: string;
			};
			generateBodies.push({ ...body, serverVersion: version });
			if (options.generateDelayMs) await new Promise((r) => setTimeout(r, options.generateDelayMs));
			if (body.instruction && options.refineStatus === 429) {
				return json(
					{
						error: 'flow_generation_limit',
						message: "The free plan includes 1 flow generation a month, and you've used it. Upgrade to Bareframe Pro for more.",
					},
					429,
				);
			}
			if (body.baseVersion !== version) return json({ error: 'Version conflict', currentVersion: version }, 409);
			let raw: unknown = AI_FLOW;
			if (body.instruction) {
				const current = flowSpecFromDocument(document);
				raw = {
					screens: [...current.screens, { id: 'reminders', name: 'Reminders', states: ['default'] }],
					connections: [...current.connections, { from: 'home', to: 'reminders', trigger: 'Reminders' }],
				};
			}
			const { spec, repairs } = repairFlowSpec(raw);
			const description = body.description ?? document.project.productBrief?.description ?? '';
			const platforms = body.platforms ?? document.project.productBrief?.platforms ?? ['mobile'];
			document = applyFlowSpec(document, spec, { platform: platformForDevices(platforms), platforms, description, newId }).document;
			version += 1;
			return json({
				version,
				document,
				screens: spec.screens.length,
				connections: spec.connections.length,
				refined: Boolean(body.instruction),
				repairs,
				attempts: 1,
			});
		}
		if (p.endsWith(`/api/projects/${PROJECT_ID}`)) return json({ id: PROJECT_ID, name: 'Habitual', version, document });
		if (p.endsWith('/events')) return route.fulfill({ status: 204, body: '' });
		return json({ error: 'not_found' }, 404);
	});
	return {
		generateBodies,
		designCalls,
		reviews: () => reviewsStarted,
		current: () => ({ version, document, conflicts }),
	};
}

async function openProject(page: Page) {
	await page.addInitScript(() => {
		localStorage.setItem('bareframe.flowMapTour.v1', JSON.stringify({ dismissed: true }));
	});
	await page.goto(`/#/app/project/${PROJECT_ID}`);
	await expect(page.getByTestId('describe-product-panel')).toBeVisible({ timeout: 30_000 });
}

async function describeProduct(page: Page, text: string) {
	const box = page.getByRole('textbox', { name: 'What are you building?' });
	await box.fill(text);
	await expect(box).toHaveValue(text);
}

async function expectFlowMapCards(page: Page, count: number) {
	await expect(page.getByTestId('flow-gen-toast')).toContainText(/Mapped:|Updated the flow/, { timeout: 30_000 });
	await expect(page.locator('.flow-map-card')).toHaveCount(count, { timeout: 30_000 });
}

test.describe('describe your product → flow map', () => {
	test('the panel is not rebuilt after load, so early typing is kept', async ({ page }) => {
		await mockApi(page);
		await page.addInitScript(() => {
			localStorage.setItem('bareframe.flowMapTour.v1', JSON.stringify({ dismissed: true }));
			const w = window as unknown as { __rebuilt: number };
			w.__rebuilt = 0;
			new MutationObserver((muts) => {
				for (const m of muts) {
					for (const n of m.removedNodes) if (n instanceof HTMLElement && n.matches('.flow-map-workspace')) w.__rebuilt += 1;
				}
			}).observe(document, { childList: true, subtree: true });
		});
		await page.goto(`/#/app/project/${PROJECT_ID}`);
		await expect(page.getByTestId('describe-product-panel')).toBeVisible({ timeout: 30_000 });
		await describeProduct(page, 'Habitual: a habit tracker for busy parents who want small daily routines.');
		// Sign-in and the project load finish after the first render; none of that may swap the map out.
		await page.waitForTimeout(1500);
		expect(await page.evaluate(() => (window as unknown as { __rebuilt: number }).__rebuilt)).toBe(0);
		await expect(page.getByRole('textbox', { name: 'What are you building?' })).toHaveValue(/^Habitual/);
	});

	test('maps a described product onto the canvas', async ({ page }) => {
		const api = await mockApi(page, { generateDelayMs: 400 });
		await openProject(page);
		const panel = page.getByTestId('describe-product-panel');
		await expect(panel.getByRole('heading', { name: 'Start with your product' })).toBeVisible();

		await panel.getByRole('button', { name: 'Map my flow' }).click();
		await expect(panel.getByText('Add a little more detail')).toBeVisible();
		await expect(panel.getByRole('textbox', { name: 'What are you building?' })).toHaveAttribute('aria-invalid', 'true');

		await describeProduct(page, 'Habitual: a habit tracker for busy parents who want small daily routines.');
		await panel.getByRole('checkbox', { name: 'Mobile' }).uncheck();
		await panel.getByRole('checkbox', { name: 'Tablet' }).check();
		await panel.getByRole('button', { name: 'Map my flow' }).click();
		await expect(panel.getByRole('button', { name: 'Mapping your screens…' })).toBeDisabled();

		await expectFlowMapCards(page, 4);
		await expect(page.getByTestId('describe-product-panel')).toHaveCount(0);
		await expect(page.getByTestId('flow-gen-toast')).toContainText('Mapped: 4 screens, 3 links');
		await expect(page.locator('.flow-map-card__footer')).toContainText(['Welcome', 'Sign up', 'Home', 'Habit detail']);
		// Generation is based on the server's current version (an autosave may have landed first).
		const [first] = api.generateBodies;
		expect(first).toMatchObject({ platforms: ['tablet'] });
		expect(first.baseVersion).toBe(first.serverVersion);

		// Generated screens sit left to right in flow order.
		const xs = await page.locator('.flow-map-card').evaluateAll((cards) => cards.map((c) => c.getBoundingClientRect().x));
		expect(xs[0]).toBeLessThan(xs[2]!);

		// The canvas adopted the server version, so autosave (camera fit) saves on top without a conflict.
		await page.waitForTimeout(1500);
		expect(api.current().conflicts).toBe(0);
		expect(api.current().version).toBeGreaterThanOrEqual(2);
	});

	test('platforms are checkboxes: several can be chosen, and at least one is required', async ({ page }) => {
		const api = await mockApi(page);
		await openProject(page);
		const group = page.getByRole('group', { name: 'Platforms' });
		await expect(group.getByRole('checkbox', { name: 'Mobile' })).toBeChecked();
		await group.getByRole('checkbox', { name: 'Desktop' }).focus();
		await page.keyboard.press('Space');
		await expect(group.getByRole('checkbox', { name: 'Desktop' })).toBeChecked();

		await group.getByRole('checkbox', { name: 'Mobile' }).uncheck();
		await group.getByRole('checkbox', { name: 'Desktop' }).uncheck();
		await describeProduct(page, 'Habitual: a habit tracker for busy parents who want small daily routines.');
		await page.getByRole('button', { name: 'Map my flow' }).click();
		await expect(group.getByText('Choose at least one platform.')).toBeVisible();
		expect(api.generateBodies).toHaveLength(0);

		await group.getByRole('checkbox', { name: 'Mobile' }).check();
		await group.getByRole('checkbox', { name: 'Desktop' }).check();
		await page.getByRole('button', { name: 'Map my flow' }).click();
		await expectFlowMapCards(page, 4);
		expect(api.generateBodies[0]).toMatchObject({ platforms: ['mobile', 'desktop'] });
	});

	test('refines the flow with a follow-up instruction', async ({ page }) => {
		await mockApi(page);
		await openProject(page);
		await describeProduct(page, 'Habitual: a habit tracker for busy parents who want small daily routines.');
		await page.getByRole('button', { name: 'Map my flow' }).click();
		await expectFlowMapCards(page, 4);

		const open = page.getByTestId('flow-refine-open');
		await open.click();
		const dialog = page.getByRole('dialog', { name: 'Refine flow' });
		await expect(dialog).toBeVisible();
		await expect(dialog.getByRole('textbox', { name: 'What should change?' })).toBeFocused();
		await dialog.getByRole('textbox', { name: 'What should change?' }).fill('add a reminders screen');
		await dialog.getByRole('button', { name: 'Update flow' }).click();
		await expect(dialog).toHaveCount(0);
		await expect(page.locator('.flow-map-card')).toHaveCount(5);
		await expect(page.locator('.flow-map-card__footer').last()).toContainText('Reminders');
		await expect(page.getByTestId('flow-gen-toast')).toContainText('Updated the flow');
	});

	test('shows the plan limit message and closes on Escape', async ({ page }) => {
		await mockApi(page, { refineStatus: 429 });
		await openProject(page);
		await describeProduct(page, 'Habitual: a habit tracker for busy parents who want small daily routines.');
		await page.getByRole('button', { name: 'Map my flow' }).click();
		await expectFlowMapCards(page, 4);

		await page.getByTestId('flow-refine-open').click();
		const dialog = page.getByRole('dialog', { name: 'Refine flow' });
		await dialog.getByRole('textbox', { name: 'What should change?' }).fill('add a reminders screen');
		await dialog.getByRole('button', { name: 'Update flow' }).click();
		await expect(dialog.getByRole('alert')).toContainText('free plan includes 1 flow generation');
		await expect(page.locator('.flow-map-card')).toHaveCount(4);
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(page.getByTestId('flow-refine-open')).toBeFocused();
	});
});

async function openMappedProject(page: Page, options: MockOptions = {}) {
	const api = await mockApi(page, options);
	await openProject(page);
	await describeProduct(page, 'Habitual: a habit tracker for busy parents who want small daily routines.');
	await page.getByRole('button', { name: 'Map my flow' }).click();
	await expectFlowMapCards(page, 4);
	return api;
}

test.describe('generate screen designs', () => {
	test('each screen card has a Generate design button', async ({ page, isMobile }) => {
		const api = await openMappedProject(page);
		const button = page.getByRole('button', { name: 'Generate design for Welcome' });
		await expect(button).toBeAttached();
		if (!isMobile) {
			await button.click();
			await expect(page.getByRole('button', { name: 'Regenerate design for Welcome' })).toBeVisible({ timeout: 15_000 });
			expect(api.designCalls[0]?.device).toBe('phone');
		}
	});

	test('designs one screen for the chosen device, then runs the AI review', async ({ page }) => {
		const api = await openMappedProject(page);
		const bar = page.getByTestId('design-bar');
		await bar.getByRole('button', { name: /Tablet/ }).click();
		await expect(bar.getByRole('button', { name: /Tablet/ })).toHaveAttribute('aria-pressed', 'true');

		// The screen's context menu works at any zoom (the card button can be tiny on a phone, and
		// the card may sit under the zoom bar), so open it from the keyboard.
		await page.getByRole('button', { name: 'Sign up', exact: true }).focus();
		await page.keyboard.press('Shift+F10');
		await page.getByRole('menuitem', { name: 'Generate design' }).click();
		await expect(page.getByRole('button', { name: 'Regenerate design for Sign up' })).toBeAttached({ timeout: 15_000 });
		expect(api.designCalls).toEqual([{ pageId: expect.any(String), device: 'tablet' }]);

		// The design is the screen's thumbnail on the map.
		const thumb = page.frameLocator('iframe[title="Preview Sign up"]').first();
		await expect(thumb.getByRole('heading', { name: 'Sign up' })).toBeVisible();
		await expect(thumb.getByRole('button', { name: 'Create account' })).toBeVisible();
		const signUp = api.current().document.project.frames.find((f) => f.name === 'Sign up')!;
		expect(signUp.devicePresetId).toBe('tablet');

		await expect(page.getByTestId('design-result')).toContainText('Running');
		await expect.poll(() => api.reviews()).toBe(1);
		await expect(page.getByText('Sign up has no password rules').first()).toBeVisible({ timeout: 15_000 });
	});

	test('generates all screens as a queue that can be cancelled', async ({ page }) => {
		const api = await openMappedProject(page, { designDelayMs: 700 });
		await page.getByTestId('design-all').click();
		await expect(page.getByTestId('design-progress')).toContainText('Designing 1 of 4');
		// Wait for the second screen to start (a version-conflict retry repeats the first screen's call).
		const screensStarted = () => new Set(api.designCalls.map((c) => c.pageId)).size;
		await expect.poll(screensStarted, { timeout: 15_000 }).toBe(2);
		const callsAtCancel = api.designCalls.length;
		await page.getByTestId('design-cancel').click({ force: true });
		await expect(page.getByTestId('design-result')).toContainText('Cancelled');
		await expect(page.getByTestId('design-result')).toContainText(/Designed [12] of 4 screens/);
		await expect.poll(() => api.designCalls.length, { timeout: 5_000 }).toBe(callsAtCancel);
		expect(screensStarted()).toBe(2);
		await expect(page.getByTestId('design-all')).toBeEnabled();
	});

	test('panning the map does not reload the screen previews', async ({ page }) => {
		// Freshly mapped screens have no content yet, so each card shows a generated template preview.
		await openMappedProject(page);
		await expect(page.locator('.flow-map-card .frame-preview-shell--ready')).toHaveCount(4, { timeout: 15_000 });
		// Let the camera fit settle before counting.
		await page.waitForTimeout(700);

		const result = await page.evaluate(async () => {
			let loads = 0;
			document.querySelectorAll('.flow-map-card iframe').forEach((f) => f.addEventListener('load', () => (loads += 1)));
			const world = document.querySelector<HTMLElement>('.flow-map-world')!;
			const grid = document.querySelector<HTMLElement>('.flow-map-grid')!;
			const before = world.style.transform;
			for (let i = 0; i < 12; i++) {
				grid.dispatchEvent(new WheelEvent('wheel', { deltaX: 12, deltaY: 6, bubbles: true, cancelable: true }));
				await new Promise((r) => setTimeout(r, 20));
			}
			await new Promise((r) => setTimeout(r, 400));
			return { moved: world.style.transform !== before, loads, ready: document.querySelectorAll('.flow-map-card .frame-preview-shell--ready').length };
		});
		expect(result.moved).toBe(true);
		// Each reload blanks the card for a moment: that was the flicker while moving.
		expect(result.loads).toBe(0);
		expect(result.ready).toBe(4);

		// Selecting a card re-renders the map too; previews must not reload then either.
		await page.evaluate(() => {
			(window as unknown as { __loads: number }).__loads = 0;
			document
				.querySelectorAll('.flow-map-card iframe')
				.forEach((f) => f.addEventListener('load', () => ((window as unknown as { __loads: number }).__loads += 1)));
		});
		// From the keyboard: after the pan a card can sit off-screen or under the zoom bar on a phone.
		for (const name of ['Sign up', 'Home']) {
			const card = page.getByRole('button', { name, exact: true });
			await card.focus();
			await page.keyboard.press('Enter');
			await expect(card).toHaveAttribute('aria-pressed', 'true');
		}
		await page.waitForTimeout(400);
		expect(await page.evaluate(() => (window as unknown as { __loads: number }).__loads)).toBe(0);
	});

	test('cards take the shape of the chosen device without overlapping', async ({ page }) => {
		await openMappedProject(page);
		const boxes = () =>
			page.locator('.flow-map-card').evaluateAll((cards) =>
				cards
					.map((c) => ({ x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }))
					.sort((a, b) => a.x - b.x || a.y - b.y),
			);
		const bar = page.getByTestId('design-bar');
		const phone = await boxes();
		expect(phone[0]!.h).toBeGreaterThan(phone[0]!.w);

		await bar.getByRole('button', { name: /Desktop/ }).click();
		await expect.poll(async () => (await boxes())[0]!.w).toBeGreaterThan(phone[0]!.w);
		const desktop = await boxes();
		expect(desktop[0]!.w).toBeGreaterThan(desktop[0]!.h);
		// Screens in the same row keep a gap between them at the bigger size.
		for (let i = 1; i < desktop.length; i++) {
			const a = desktop[i - 1]!;
			const b = desktop[i]!;
			if (Math.abs(a.y - b.y) < 1) expect(b.x).toBeGreaterThan(a.x + a.w + 40);
		}
		// The thumbnail fills the card's width at the device's own proportions.
		const thumb = await page.locator('.flow-map-card').first().evaluate((c) => {
			const inner = c.querySelector<HTMLElement>('.flow-map-card__thumb-inner')!;
			// Screen sizes include the map's zoom; the ratio cancels it out.
			return { card: c.offsetWidth, ratio: inner.getBoundingClientRect().width / c.getBoundingClientRect().width };
		});
		expect(Math.abs(thumb.ratio * thumb.card - (thumb.card - 2))).toBeLessThan(2);

		await bar.getByRole('button', { name: /Tablet/ }).click();
		await expect.poll(async () => (await boxes())[0]!.w).toBeLessThan(desktop[0]!.w);
	});

	test('the + on a card adds the next screen, linked and laid out', async ({ page }) => {
		await openMappedProject(page);
		await page.getByRole('button', { name: 'Add a screen after Home' }).click();
		const menu = page.getByTestId('add-next-menu');
		await expect(menu).toContainText('Next screen after Home');
		await expect(menu.getByRole('searchbox', { name: 'Find a screen' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(menu).toHaveCount(0);

		await page.getByRole('button', { name: 'Add a screen after Home' }).click();
		await menu.getByRole('searchbox', { name: 'Find a screen' }).fill('check');
		await menu.getByRole('button', { name: 'Checkout', exact: true }).click();
		await expect(menu).toHaveCount(0);
		await expect(page.locator('.flow-map-card')).toHaveCount(5);
		await expect(page.getByRole('button', { name: 'Checkout', exact: true })).toBeAttached();
		await expect(page.locator('.flow-map-edges')).toContainText('Continue');
		// It starts from the checkout template, not an empty page.
		const thumb = page.frameLocator('iframe[title="Preview Checkout"]').first();
		await expect(thumb.locator('button, input').first()).toBeAttached();

		// A blank screen is one click away too.
		await page.getByRole('button', { name: 'Add a screen after Checkout' }).click();
		await menu.getByRole('button', { name: 'Blank screen' }).click();
		await expect(page.locator('.flow-map-card')).toHaveCount(6);
		await expect(page.getByRole('button', { name: 'New screen', exact: true })).toBeAttached();
	});

	test('keeps going when an autosave lands mid-queue', async ({ page }) => {
		const api = await openMappedProject(page, { saveDuringFirstDesign: true });
		await page.getByTestId('design-all').click();
		await expect(page.getByTestId('design-result')).toContainText('Designed 4 of 4 screens', { timeout: 15_000 });
		await expect(page.getByTestId('design-result')).not.toHaveAttribute('role', 'alert');
		// The first screen was retried once on the new version.
		expect(api.designCalls).toHaveLength(5);
		expect(api.designCalls[0]!.pageId).toBe(api.designCalls[1]!.pageId);
	});

	test('stops the queue at the plan limit and says why', async ({ page }) => {
		test.setTimeout(60_000);
		const api = await openMappedProject(page, { designAllowance: 3 });
		await page.getByTestId('design-all').click();
		const result = page.getByTestId('design-result');
		await expect(result).toContainText('Designed 3 of 4 screens', { timeout: 30_000 });
		await expect(result).toContainText('free plan includes 3 screen designs');
		await expect(result).toHaveAttribute('role', 'alert');
		expect(api.designCalls).toHaveLength(4);
	});

	test('designed screens show in the click-through prototype', async ({ page }) => {
		await openMappedProject(page);
		await page.getByTestId('design-all').click();
		await expect(page.getByTestId('design-result')).toContainText('Designed 4 of 4 screens', { timeout: 20_000 });
		await page.getByTestId('flow-mode-prototype').click();
		const screen = page.frameLocator('.proto-stage iframe, [class*="proto"] iframe').first();
		await expect(screen.getByRole('heading', { name: 'Welcome' })).toBeVisible({ timeout: 15_000 });
		await page.getByRole('button', { name: /Get started: go to Sign up/ }).click();
		await expect(page.frameLocator('[class*="proto"] iframe').first().getByRole('heading', { name: 'Sign up' })).toBeVisible();
	});
});

test.describe('without LLM writer', () => {
	test('still maps flows and generates screen templates', async ({ page }) => {
		const api = await mockApi(page, { llm: false });
		await page.addInitScript(() => {
			localStorage.setItem('bareframe.flowMapTour.v1', JSON.stringify({ dismissed: true }));
		});
		await page.goto(`/#/app/project/${PROJECT_ID}`);
		const panel = page.getByTestId('describe-product-panel');
		await expect(panel.getByRole('heading', { name: 'Start with your product' })).toBeVisible({ timeout: 30_000 });
		await describeProduct(page, 'Acme Shop: an ecommerce store with catalog, cart and checkout.');
		await panel.getByRole('button', { name: 'Map my flow' }).click();
		await expectFlowMapCards(page, 4);
		await expect(page.getByTestId('describe-product-panel')).toHaveCount(0);
		expect(api.generateBodies.length).toBeGreaterThan(0);
		await expect(page.getByTestId('design-bar')).toBeVisible();
		await expect(page.getByTestId('flow-refine-open')).toBeVisible();
	});

	test('add a screen yourself switches to Edit with a screen', async ({ page }) => {
		await mockApi(page, { llm: false });
		await page.addInitScript(() => {
			localStorage.setItem('bareframe.flowMapTour.v1', JSON.stringify({ dismissed: true }));
		});
		await page.goto(`/#/app/project/${PROJECT_ID}`);
		await page.getByTestId('start-blank').click({ timeout: 30_000 });
		await expect(page.locator('.flow-map-card')).toHaveCount(1);
		await expect(page.getByRole('tab', { name: 'Edit' })).toHaveAttribute('aria-selected', 'true');
	});
});

test('with AI, a starter flow is still one click away', async ({ page }) => {
	const api = await mockApi(page);
	await openProject(page);
	await page.getByTestId('use-starter-flow').click();
	await page.getByRole('button', { name: 'Create a starter flow' }).click();
	await expect(page.getByTestId('flow-gen-toast')).toContainText('Started from');
	expect(api.generateBodies).toHaveLength(0);
	await expect(page.getByTestId('flow-refine-open')).toBeVisible();
});

