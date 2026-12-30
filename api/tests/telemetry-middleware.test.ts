import { Hono } from 'hono';
import { describe, expect, it, vi } from 'vitest';
import type { TelemetryClient } from '../src/telemetry/client.js';
import { registerTelemetryMiddleware } from '../src/telemetry/middleware.js';

describe('error reports', () => {
	const logApiError = vi.fn();
	const app = new Hono();
	registerTelemetryMiddleware(app, { enabled: true, logApiError } as unknown as TelemetryClient);
	const share = new Hono();
	share.use('*', (_c, next) => next());
	share.get('/share/:token', (c) => {
		if (c.req.query('throw')) throw new Error('boom');
		return c.json({}, 503);
	});
	app.route('/api', share);

	it.each([
		['thrown', '?throw=1', 500],
		['returned', '', 503],
	])('sends a %s error once, without the private link', async (_kind, query, status) => {
		logApiError.mockClear();
		const res = await app.request(`/api/share/private-token${query}`);
		expect(res.status).toBe(status);
		expect(logApiError).toHaveBeenCalledOnce();
		expect(logApiError.mock.calls[0]![0]).toMatchObject({ route: '/api/share/:token', status });
	});
});
