declare global {
	interface Window {
		tm?: ((name: string, props?: Record<string, unknown>) => void) & {
			own?: (value: boolean) => void;
			track?: (name: string, props?: Record<string, unknown>) => void;
		};
		telemetry?: { track: (name: string, props?: Record<string, unknown>) => void; own?: (value: boolean) => void };
	}
}

const FORBIDDEN_KEYS =
	/^(email|e_mail|name|login|username|url|uri|href|project_?name|site_?name|token|secret|password)$/i;

const EMAIL_LIKE = /@/;
const URL_LIKE = /^https?:\/\//i;

export function sanitizeClientProps(
	props?: Record<string, unknown>,
): Record<string, string | number | boolean> | undefined {
	if (!props) return undefined;
	const out: Record<string, string | number | boolean> = {};
	for (const [key, value] of Object.entries(props)) {
		if (FORBIDDEN_KEYS.test(key)) continue;
		if (value == null) continue;
		if (typeof value === 'number' && Number.isFinite(value)) {
			out[key] = value;
			continue;
		}
		if (typeof value === 'boolean') {
			out[key] = value;
			continue;
		}
		if (typeof value === 'string') {
			const trimmed = value.slice(0, 200);
			if (EMAIL_LIKE.test(trimmed) || URL_LIKE.test(trimmed)) continue;
			out[key] = trimmed;
		}
	}
	return Object.keys(out).length ? out : undefined;
}

function invokeTm(name: string, props?: Record<string, string | number | boolean>): void {
	try {
		const fn = typeof window.tm === 'function' ? window.tm : window.telemetry?.track;
		if (typeof fn !== 'function') return;
		fn(name, props);
	} catch {
		// never throw
	}
}

/** Safe product analytics wrapper over s.js `tm()`. No-op when telemetry is not loaded. */
export function trackProductEvent(name: string, props?: Record<string, unknown>): void {
	const safe = sanitizeClientProps(props);
	invokeTm(name, safe);
}