const FORBIDDEN_KEYS =
	/^(email|e_mail|name|login|username|url|uri|href|project_?name|site_?name|token|secret|password|authorization)$/i;

const EMAIL_LIKE = /@/;
const URL_LIKE = /^https?:\/\//i;

export function sanitizeTelemetryProps(
	props: Record<string, unknown> | undefined,
): Record<string, string | number | boolean> {
	if (!props) return {};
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
	return out;
}