import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** The pages search engines read. Each has a real address, unlike the app, whose addresses start with #. */

const sitemap = readFileSync('prototype/public/sitemap.xml', 'utf8');
const paths = [...sitemap.matchAll(/<loc>https:\/\/bareframe\.org(\/guides\/[^<]*)<\/loc>/g)].map((m) => m[1]!);

test('the sitemap and robots file are served as files', async ({ request }) => {
	expect(await (await request.get('/sitemap.xml')).text()).toContain('<urlset');
	expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://bareframe.org/sitemap.xml');
	expect(paths.length).toBeGreaterThan(3);
});

for (const path of paths) {
	test(`${path} reads well and links to pages that exist`, async ({ page, request }) => {
		await page.goto(path);
		await expect(page.locator('h1')).toHaveCount(1);
		await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://bareframe.org${path}`);

		for (const img of await page.locator('img').all()) {
			await img.scrollIntoViewIfNeeded();
			await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

		const links = await page.locator('a[href^="/guides/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
		for (const href of new Set(links)) {
			expect(await (await request.get(href)).text(), href).toContain(`<link rel="canonical" href="https://bareframe.org${href}">`);
		}
		const { violations } = await new AxeBuilder({ page }).analyze();
		expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
	});
}
