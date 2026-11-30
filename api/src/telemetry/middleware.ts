import type { Hono } from 'hono';
import type { TelemetryClient } from './client.js';

export function registerTelemetryMiddleware(app: Hono, telemetry: TelemetryClient): void {
	app.onError((err, c) => {
		if (telemetry.enabled) {
			telemetry.logApiError({
				route: c.req.path,
				method: c.req.method,
				status: 500,
				message: err instanceof Error ? err.message : String(err),
				stack: err instanceof Error ? err.stack : undefined,
			});
		}
		return c.json({ error: 'internal_error' }, 500);
	});

	app.use('*', async (c, next) => {
		await next();
		const status = c.res.status;
		if (status >= 500 && telemetry.enabled) {
			telemetry.logApiError({
				route: c.req.path,
				method: c.req.method,
				status,
				message: `HTTP ${status}`,
			});
		}
	});
}