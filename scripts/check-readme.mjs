#!/usr/bin/env node
/** The README and the homepage must open with the same line. */
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const site = read('prototype/src/pages/site/Landing.tsx').match(/<h1\b[^>]*>([^<{]+)<\/h1>/)?.[1].trim();
const readme = read('README.md')
	.split('\n')
	.map((line) => line.trim())
	.find((line) => line && !line.startsWith('#'));

if (!site) {
	console.error('No plain-text <h1> found in prototype/src/pages/site/Landing.tsx.');
	process.exit(1);
}
if (readme !== site) {
	console.error(`The README and the homepage open differently.\n  README:   ${readme}\n  Homepage: ${site}`);
	process.exit(1);
}
console.log(`README and homepage both open with "${site}".`);
