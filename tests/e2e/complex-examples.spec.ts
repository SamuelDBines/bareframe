import type { Page } from '@playwright/test';
import { test, expect } from '@playwright/test';

const JOURNEY_MAP_ROUTES = [
	{ path: '/#/demo/find-a-walk', cards: 6 },
	{ path: '/#/demo/journey-review', cards: 6 },
	{ path: '/#/demo/marketplace-fulfilment', cards: 7 },
	{ path: '/#/demo/med-schedule', cards: 8 },
	{ path: '/#/demo/b2b-workspace', cards: 7 },
	{ path: '/#/demo/saas-onboarding', cards: 6 },
	{ path: '/#/demo/commerce-booking', cards: 5 },
] as const;

test.describe('public journey examples', () => {
	test('examples gallery lists all journey demos in one grid', async ({ page }) => {
		await page.goto('/#/examples');
		await expect(page.getByRole('heading', { name: /See Bareframe on a real flow/i })).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Complex journeys' })).toHaveCount(0);
		const cards = page.locator('.example-card');
		expect(await cards.count()).toBe(8);
		await expect(page.getByRole('link', { name: /LatticeDesk/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Arbor Market/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /MedSchedule/ })).toBeVisible();
		await expect(page.locator('.example-card__cta').first()).toHaveText('Open example →');
		// Each card shows its real pages, one at desktop size and one on a phone.
		await expect(cards.getByTestId('page-view')).toHaveCount(16);
	});

	for (const route of JOURNEY_MAP_ROUTES) {
		test(`smoke: ${route.path} map loads`, async ({ page }) => {
			await page.goto(route.path);
			await expect(page.getByTestId('flow-map-workspace')).toBeVisible({ timeout: 30_000 });
			await expect(page.locator('.flow-map-card').first()).toBeVisible();
			await expect(page.locator('.flow-map-card')).toHaveCount(route.cards);
			await expect(page.locator('.flow-map-card .map-flag').first()).toBeVisible();
		});
	}

	test('b2b prototype exposes branch hotspots', async ({ page }) => {
		await page.goto('/#/demo/b2b-workspace');
		await expect(page.getByTestId('flow-map-workspace')).toBeVisible({ timeout: 30_000 });
		await page.getByTestId('flow-mode-prototype').click();
		await expect(page.getByTestId('prototype-player')).toBeVisible();
		// Three pages in, a manager can say yes or no.
		for (const name of ['New request', 'Send for approval', 'Open the approval']) {
			await page.getByTestId('prototype-player').getByTestId('page-view').getByText(name, { exact: true }).click();
		}
		const hotspots = page.locator('.proto-hotspot');
		await expect(hotspots.first()).toBeVisible();
		expect(await hotspots.count()).toBeGreaterThanOrEqual(2);
		await page.getByRole('button', { name: 'Close prototype' }).click();
	});

	test('every example opens in the same example layout', async ({ page }) => {
		await page.goto('/#/examples');
		const hrefs = await page.locator('.example-card').evaluateAll((cards) =>
			cards.map((c) => (c.closest('a') ?? c.querySelector('a'))?.getAttribute('href') ?? ''),
		);
		expect(hrefs).toHaveLength(8);
		for (const href of hrefs) {
			await page.goto(`/${href.replace(/^\//, '')}`);
			await expect(page.getByTestId('example-stage'), href).toBeVisible({ timeout: 30_000 });
			await expect(page.getByRole('link', { name: 'All examples' }), href).toBeVisible();
			await expect(page.getByRole('heading', { level: 1 }), href).toBeVisible();
		}
	});

	test('scrolling over an example map scrolls the page, not the map', async ({ page, isMobile }) => {
		test.skip(isMobile, 'Wheel scrolling is a desktop interaction');
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/#/demo/b2b-workspace');
		const viewport = page.getByTestId('flow-map-viewport');
		await expect(page.locator('.flow-map-card').first()).toBeVisible({ timeout: 30_000 });
		// Wait for the initial fit to settle, then note the map's camera. The map refits when the web
		// font changes the toolbar's height, and slow browsers draw that late, so wait for real frames.
		await page.evaluate(async () => {
			await document.fonts.ready;
			for (let i = 0; i < 5; i++) await new Promise((r) => requestAnimationFrame(r));
		});
		await page.waitForTimeout(700);
		const camera = () => page.locator('.flow-map-world').evaluate((el) => (el as HTMLElement).style.transform);
		const before = await camera();
		const box = (await viewport.boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + 40);
		await page.mouse.wheel(0, 600);
		await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
		// The page scrolled; the map itself did not pan.
		expect(await camera()).toBe(before);

		// Scrolled to the end, the whole map stage is in view below the site header.
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		const stage = (await page.getByTestId('example-stage').boundingBox())!;
		expect(stage.y).toBeGreaterThanOrEqual(64);
		expect(stage.y + stage.height).toBeLessThanOrEqual(800);
	});
});

test.describe('homepage', () => {
	/** Scroll to the middle of one of the story's steps. */
	const scrollToStep = (page: Page, step: number) =>
		page.evaluate((i) => {
			const story = document.querySelector<HTMLElement>('.story')!;
			const stage = story.firstElementChild as HTMLElement;
			const top = parseFloat(getComputedStyle(stage).top);
			const distance = story.offsetHeight - stage.offsetHeight;
			window.scrollTo({ top: story.getBoundingClientRect().top + window.scrollY - top + (distance * (i + 0.5)) / 5, behavior: 'instant' });
		}, step);

	test('scrolling tells the story: three sizes, the journey, where people leave', async ({ page }) => {
		await page.goto('/#/');
		await expect(page.locator('.hero__title')).toHaveText(/pages and the journey between them/);
		const demo = page.getByTestId('page-demo');
		const width = () => demo.getByTestId('page-view').first().evaluate((el) => parseInt((el as HTMLElement).style.width, 10));
		const notes = demo.getByRole('complementary', { name: 'Where people leave' });

		for (const [step, w] of [[0, 1120], [1, 768], [2, 390]] as const) {
			await scrollToStep(page, step);
			// WebKit without a GPU can take several seconds over its first paint.
			await expect.poll(width, { timeout: 15_000 }).toBe(w);
		}
		await expect(notes).toBeHidden();

		await scrollToStep(page, 3);
		await expect(demo.getByText('You are here')).toBeVisible();
		// The whole journey fits on the stage.
		await expect
			.poll(() =>
				demo.evaluate((el) => {
					const stage = el.querySelector('.story__view')!.getBoundingClientRect();
					return [...el.querySelectorAll('[data-testid="story-page"]')].filter((p) => {
						const r = p.getBoundingClientRect();
						return r.left >= stage.left && r.right <= stage.right && r.top >= stage.top && r.bottom <= stage.bottom;
					}).length;
				}),
			)
			.toBe(6);

		await scrollToStep(page, 4);
		await expect(notes.getByText('An account comes before the price')).toBeVisible();
		await expect(demo.getByText('People leave here')).toHaveCount(2);

		await scrollToStep(page, 0);
		await expect.poll(width).toBe(1120);
		await expect(page.getByText(/pricing|upgrade|£\d|per month/i)).toHaveCount(0);
	});

	test('a fast scroll still shows every step', async ({ page }) => {
		test.slow();
		await page.goto('/#/');
		const demo = page.getByTestId('page-demo');
		await expect(demo.getByTestId('page-view').first()).toBeVisible();
		/** Flicks: a wheel or finger moves, then the page carries on by itself. Works the same in every browser. */
		const flick = (distance: number) =>
			page.evaluate(async (total) => {
				window.dispatchEvent(new Event('wheel'));
				for (let i = 0; i < 20; i++) {
					window.scrollBy({ top: total / 20, behavior: 'instant' });
					await new Promise((r) => requestAnimationFrame(r));
				}
			}, distance);
		type Watch = { steps: string[]; lastStepAt: number; leftAt: number };
		await page.evaluate(() => {
			const el = document.querySelector<HTMLElement>('[data-testid="page-demo"]')!;
			const watch: Watch = { steps: [el.dataset.step!], lastStepAt: Infinity, leftAt: Infinity };
			(window as unknown as { watch: Watch }).watch = watch;
			new MutationObserver(() => {
				watch.steps.push(el.dataset.step!);
				if (el.dataset.step === '4') watch.lastStepAt = performance.now();
			}).observe(el, { attributeFilter: ['data-step'] });
			window.addEventListener('scroll', () => {
				if (el.getBoundingClientRect().top < 0 && watch.leftAt === Infinity) watch.leftAt = performance.now();
			});
		});
		// Far enough to have flown past the whole story.
		await flick(page.viewportSize()!.height * 5);
		await expect(demo).toHaveAttribute('data-step', '4');
		const watch = await page.evaluate(() => {
			const { steps, lastStepAt, leftAt } = (window as unknown as { watch: Watch }).watch;
			return { steps, held: leftAt === Infinity || leftAt - lastStepAt > 900 };
		});
		// Every step in turn, and the story stays put until the last has had a second. (On a slow machine the
		// flick itself can outlast that second.)
		expect(watch).toEqual({ steps: ['0', '1', '2', '3', '4'], held: true });

		// Once it has been seen, the page moves on.
		await page.waitForTimeout(1200);
		await flick(page.viewportSize()!.height * 3);
		await expect(demo).not.toBeInViewport({ ratio: 0.9 });
	});

	test('picking a size moves the story to it', async ({ page }) => {
		await page.goto('/#/');
		const demo = page.getByTestId('page-demo');
		for (const name of ['Mobile', 'Desktop', 'Tablet']) {
			await demo.getByRole('button', { name: new RegExp(name) }).click();
			await expect(demo.getByRole('button', { name: new RegExp(name) })).toHaveAttribute('aria-pressed', 'true');
		}
	});

	test('hovering a size keeps its name readable', async ({ page, isMobile }) => {
		test.skip(isMobile, 'Touch screens have no hover');
		await page.goto('/#/');
		const button = page.getByTestId('page-demo').getByRole('button', { name: /Mobile/ });
		await button.hover();
		await page.waitForTimeout(300);
		// It used to turn white on white.
		expect(await button.evaluate((el) => getComputedStyle(el).color)).not.toBe('rgb(255, 255, 255)');
	});

	test('old pricing links land on the homepage', async ({ page }) => {
		await page.goto('/#/pricing');
		await expect(page.getByTestId('page-demo')).toBeVisible();
	});
});
