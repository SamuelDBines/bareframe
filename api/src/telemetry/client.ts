import type { Config } from '../config.js';
import { sanitizeTelemetryProps } from './sanitize.js';

export type TelemetryLogLine = {
	level?: 'error' | 'fatal' | 'info';
	msg?: string;
	message?: string;
	stack?: string;
	status?: number;
	attrs?: Record<string, string | number | boolean>;
};

export type TelemetryClient = {
	enabled: boolean;
	trackEvent: (name: string, props?: Record<string, unknown>, path?: string) => void;
	trackSignup: (method: string, opts?: { path?: string; plan?: string; props?: Record<string, unknown> }) => void;
	logLines: (lines: TelemetryLogLine[]) => void;
	logApiError: (input: {
		route: string;
		method: string;
		status: number;
		message: string;
		stack?: string;
	}) => void;
};

const DEFAULT_TIMEOUT_MS = 2500;

function trimBase(url: string): string {
	return url.replace(/\/$/, '');
}

async function postJson(
	url: string,
	secret: string,
	body: unknown,
	timeoutMs: number,
	fetchImpl: typeof fetch,
): Promise<void> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		await fetchImpl(url, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${secret}`,
				'Content-Type': 'application/json',
			},
			body: JSON.stringify(body),
			signal: controller.signal,
		});
	} catch {
		// Telemetry must never affect API requests.
	} finally {
		clearTimeout(timer);
	}
}

export function createTelemetryClient(
	config: Pick<Config, 'telemetryUrl' | 'telemetrySecret'>,
	options?: { fetchImpl?: typeof fetch; timeoutMs?: number },
): TelemetryClient {
	const base = config.telemetryUrl ? trimBase(config.telemetryUrl) : null;
	const secret = config.telemetrySecret?.trim() ?? '';
	const enabled = Boolean(base && secret);
	const fetchImpl = options?.fetchImpl ?? fetch;
	const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;

	const noop: TelemetryClient = {
		enabled: false,
		trackEvent() {},
		trackSignup() {},
		logLines() {},
		logApiError() {},
	};

	if (!enabled || !base) return noop;

	const enqueue = (run: () => Promise<void>) => {
		void run();
	};

	return {
		enabled: true,
		trackEvent(name, props, path = '/api') {
			const body = {
				name: String(name).slice(0, 64),
				path,
				// Without this Telemetry reads our own server as a desktop visitor.
				device: 'server',
				props: sanitizeTelemetryProps(props),
			};
			enqueue(() => postJson(`${base}/v1/events`, secret, body, timeoutMs, fetchImpl));
		},
		trackSignup(method, opts) {
			const props = { ...sanitizeTelemetryProps(opts?.props), method };
			const body = {
				path: opts?.path ?? '/api/auth/github/callback',
				method,
				plan: opts?.plan ?? 'free',
				props,
			};
			enqueue(() => postJson(`${base}/v1/signup`, secret, body, timeoutMs, fetchImpl));
		},
		logLines(lines) {
			if (!lines.length) return;
			const batch = lines.slice(0, 1000).map((line) => ({
				level: line.level ?? 'error',
				msg: line.msg,
				message: line.message,
				stack: line.stack?.slice(0, 4000),
				status: line.status,
				attrs: line.attrs ? sanitizeTelemetryProps(line.attrs as Record<string, unknown>) : undefined,
			}));
			enqueue(() => postJson(`${base}/v1/logs`, secret, batch, timeoutMs, fetchImpl));
		},
		logApiError(input) {
			this.logLines([
				{
					level: 'error',
					message: input.message.slice(0, 500),
					stack: input.stack,
					status: input.status,
					attrs: { path: input.route, method: input.method },
				},
			]);
		},
	};
}