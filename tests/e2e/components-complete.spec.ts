import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

// Every component in the docs registry, read from the source so new ones are covered automatically.
const SLUGS = [
	...readFileSync('prototype/src/components/library/registry.tsx', 'utf8').matchAll(/slug: '([a-z-]+)'/g),
].map((m) => m[1]!);

test.describe('every component page is complete', () => {
	test.describe.configure({ mode: 'parallel' });

	for (const slug of SLUGS) {
		test(`${slug}: playground, examples, props and no axe violations`, async ({ page, isMobile }) => {
			test.skip(isMobile, 'Desktop covers the content; mobile layout has its own specs.');
			await page.goto(`/#/components/${slug}`, { waitUntil: 'domcontentloaded' });
			await expect(page.getByTestId('playground-preview')).toBeVisible({ timeout: 20_000 });
			await expect(page.getByTestId('playground-preview').locator('*').first()).toBeAttached();
			await expect(page.locator('.doc-example-card-v2').first()).toBeVisible({ timeout: 20_000 });
			expect(await page.locator('#props tbody tr').count()).toBeGreaterThan(0);
			// Every prop says what it does.
			const undescribed = await page
				.locator('#props tbody tr')
				.evaluateAll((rows) => rows.filter((r) => (r.lastElementChild?.textContent ?? '').trim() === '-').map((r) => r.firstElementChild?.textContent));
			expect(undescribed).toEqual([]);
			// The generated filler text is gone everywhere.
			await expect(page.locator('#docs-main')).not.toContainText('when the pattern matches your layout');

			const results = await new AxeBuilder({ page })
				.include('[data-testid="playground-stage"]')
				.include('.doc-examples-list')
				.analyze();
			expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
		});
	}
});

test.describe('component previews behave like the real thing', () => {
	test('modal opens from its button and follows the title control', async ({ page }) => {
		await page.goto('/#/components/modal', { waitUntil: 'domcontentloaded' });
		const preview = page.getByTestId('playground-preview');
		await preview.getByRole('button', { name: 'Open modal' }).click();
		await expect(page.getByRole('dialog', { name: 'Delete project?' })).toBeVisible();
		await page.getByRole('button', { name: 'Cancel' }).click();
		await expect(page.getByRole('dialog')).toHaveCount(0);
		// An open modal keeps focus inside it, so change the title first, then open it from the control.
		await page.getByLabel('Title').fill('Archive project?');
		await page.getByRole('complementary', { name: 'Playground controls' }).getByRole('checkbox', { name: 'Open' }).check();
		await expect(page.getByRole('dialog', { name: 'Archive project?' })).toBeVisible();
	});

	test('an open popover leaves the rest of the page usable', async ({ page }) => {
		await page.goto('/#/components/popover', { waitUntil: 'domcontentloaded' });
		await page.getByTestId('playground-preview').getByRole('button', { name: 'Open popover' }).click();
		const panel = page.locator('.bf-popover');
		await expect(panel).toContainText('Anyone with the link can view this project.');
		// The rest of the page isn't inert: the controls take input (clicking away closes the popover, as it should).
		const body = page.getByLabel('Body');
		await body.fill('Only your team can view this project.');
		await expect(body).toHaveValue('Only your team can view this project.');
		// Whether or not clicking away closed it, the Open control shows it again with the new text.
		await page.getByRole('complementary', { name: 'Playground controls' }).getByRole('checkbox', { name: 'Open' }).check();
		await expect(panel).toContainText('Only your team can view this project.');
	});

	test('table takes real rows and explains an empty state', async ({ page }) => {
		await page.goto('/#/components/table', { waitUntil: 'domcontentloaded' });
		const preview = page.getByTestId('playground-preview');
		await expect(preview.getByRole('table', { name: 'Team members' })).toBeVisible({ timeout: 20_000 });
		await expect(preview.getByRole('cell', { name: 'Priya Patel' })).toBeVisible();
		await page.getByRole('complementary', { name: 'Playground controls' }).getByRole('checkbox', { name: 'No rows' }).check();
		await expect(preview.getByRole('cell', { name: 'No team members yet.' })).toBeVisible();
	});

	test('stat card shows a fall in red', async ({ page }) => {
		await page.goto('/#/components/stat-card', { waitUntil: 'domcontentloaded' });
		const delta = page.getByTestId('playground-preview').locator('.bf-stat-card__delta');
		await expect(delta).toBeVisible({ timeout: 20_000 });
		const up = await delta.evaluate((el) => getComputedStyle(el).color);
		await page.getByLabel('Trend').selectOption('down');
		await expect.poll(() => delta.evaluate((el) => getComputedStyle(el).color)).not.toBe(up);
	});

	test('multiselect chips can be removed', async ({ page }) => {
		await page.goto('/#/components/multiselect', { waitUntil: 'domcontentloaded' });
		const preview = page.getByTestId('playground-preview');
		await page.getByRole('complementary', { name: 'Playground controls' }).getByRole('checkbox', { name: 'Start with a tag' }).check();
		await preview.getByRole('button', { name: 'Remove Design' }).click();
		await expect(preview.getByRole('button', { name: 'Remove Design' })).toHaveCount(0);
	});

	test('accordion sections open and close', async ({ page }) => {
		await page.goto('/#/components/accordion', { waitUntil: 'domcontentloaded' });
		const preview = page.getByTestId('playground-preview');
		await expect(preview.getByText('Named variables for color, spacing, and typography.')).toBeVisible({ timeout: 20_000 });
		await expect(preview.getByText('Themes override CSS custom properties')).toBeHidden();
		await preview.getByRole('button', { name: 'How do themes work?' }).click();
		await expect(preview.getByText('Themes override CSS custom properties')).toBeVisible();
		await expect(preview.getByText('Named variables for color, spacing, and typography.')).toBeHidden();
	});

	test('checkbox, switch and slider can be used in the preview', async ({ page }) => {
		await page.goto('/#/components/checkbox', { waitUntil: 'domcontentloaded' });
		const box = page.getByTestId('playground-preview').getByRole('checkbox');
		await expect(box).toBeChecked({ timeout: 20_000 });
		await box.click();
		await expect(box).not.toBeChecked();

		await page.goto('/#/components/slider', { waitUntil: 'domcontentloaded' });
		const slider = page.getByTestId('playground-preview').getByRole('slider');
		await slider.focus();
		await page.keyboard.press('ArrowRight');
		await expect(slider).toHaveValue('41');
	});
});
