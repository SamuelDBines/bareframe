import { describe, expect, it } from 'vitest';
import { sanitizeTelemetryProps } from '../src/telemetry/sanitize.js';

describe('sanitizeTelemetryProps', () => {
	it('removes personal and url-like values', () => {
		expect(
			sanitizeTelemetryProps({
				method: 'github',
				email: 'x@y.com',
				site: 'https://example.com',
				count: 3,
				ok: true,
			}),
		).toEqual({ method: 'github', count: 3, ok: true });
	});
});