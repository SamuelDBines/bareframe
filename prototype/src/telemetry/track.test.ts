import { afterEach, describe, expect, it, vi } from 'vitest';
import { sanitizeClientProps, trackProductEvent } from './track';

describe('trackProductEvent', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('no-ops when tm is missing', () => {
		vi.stubGlobal('window', {} as Window);
		expect(() => trackProductEvent('login', { method: 'github' })).not.toThrow();
	});

	it('never sends email or url props', () => {
		const tm = vi.fn();
		vi.stubGlobal('window', { tm } as unknown as Window);
		trackProductEvent('checkout_started', {
			plan: 'pro',
			email: 'a@b.com',
			site_url: 'https://secret.example',
		});
		expect(tm).toHaveBeenCalledWith('checkout_started', { plan: 'pro' });
	});

	it('sanitizeClientProps drops forbidden keys', () => {
		expect(sanitizeClientProps({ method: 'github', login: 'octo', count: 2 })).toEqual({
			method: 'github',
			count: 2,
		});
	});
});