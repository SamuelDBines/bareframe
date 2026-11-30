import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTelemetryClient } from '../src/telemetry/client.js';

describe('createTelemetryClient', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.useRealTimers();
	});

	it('is a no-op when url or secret is missing', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		const client = createTelemetryClient({ telemetryUrl: null, telemetrySecret: 'sk_test' });
		expect(client.enabled).toBe(false);
		client.trackEvent('login', { method: 'github' });
		client.trackSignup('github');
		client.logLines([{ level: 'error', message: 'fail' }]);
		await Promise.resolve();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('posts events and signup when configured', async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal('fetch', fetchMock);
		const client = createTelemetryClient({
			telemetryUrl: 'https://t.example.test',
			telemetrySecret: 'sk_live_test',
		});
		expect(client.enabled).toBe(true);
		client.trackEvent('project_created', { source: 'api' });
		client.trackSignup('github', { plan: 'free' });
		await new Promise((r) => setTimeout(r, 10));
		expect(fetchMock).toHaveBeenCalledTimes(2);
		const eventCall = fetchMock.mock.calls.find((c) => String(c[0]).endsWith('/v1/events'));
		expect(eventCall?.[1]?.headers?.Authorization).toBe('Bearer sk_live_test');
		const signupCall = fetchMock.mock.calls.find((c) => String(c[0]).endsWith('/v1/signup'));
		expect(signupCall).toBeDefined();
	});

	it('swallows fetch failures and timeouts', async () => {
		vi.useFakeTimers();
		const fetchMock = vi.fn(
			() =>
				new Promise((_res, reject) => {
					setTimeout(() => reject(new Error('network')), 10_000);
				}),
		);
		vi.stubGlobal('fetch', fetchMock);
		const client = createTelemetryClient(
			{ telemetryUrl: 'https://t.example.test', telemetrySecret: 'sk_live_test' },
			{ timeoutMs: 50 },
		);
		client.trackEvent('login');
		await vi.advanceTimersByTimeAsync(100);
		expect(fetchMock).toHaveBeenCalled();
	});

	it('strips sensitive props from logs', async () => {
		const fetchMock = vi.fn().mockResolvedValue({ ok: true });
		vi.stubGlobal('fetch', fetchMock);
		const client = createTelemetryClient({
			telemetryUrl: 'https://t.example.test',
			telemetrySecret: 'sk_live_test',
		});
		client.logApiError({
			route: '/api/projects',
			method: 'POST',
			status: 500,
			message: 'boom',
		});
		await new Promise((r) => setTimeout(r, 10));
		const body = JSON.parse(String(fetchMock.mock.calls[0]![1]!.body));
		expect(body[0].attrs).toEqual({ path: '/api/projects', method: 'POST' });
		expect(body[0].message).toBe('boom');
	});
});