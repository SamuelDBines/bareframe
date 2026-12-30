import { describe, expect, it } from 'vitest';
import { nextPath, signInPath } from './signIn';

describe('where sign-in goes next', () => {
	it('comes back to the page you were on', () => {
		expect(nextPath(signInPath('/app/settings').split('?')[1]!)).toBe('/app/settings');
	});

	it('only goes to pages of this site', () => {
		for (const bad of ['', '?next=https://evil.example', '?next=//evil.example', '?next=/%5Cevil.example', '?next=javascript:alert(1)']) {
			expect(nextPath(bad)).toBe('/app');
		}
	});
});
