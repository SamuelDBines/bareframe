import type { Config } from '../config.js';

export type SendEmail = (message: { id: string; to: string; subject: string; text: string }) => Promise<void>;

/** Sends through RelayEmail, or null when it isn't set up. Errors never carry the address. */
export function createEmailSender(
	config: Pick<Config, 'relayEmailApiKey' | 'relayEmailUrl' | 'emailFrom'>,
	fetchImpl: typeof fetch = (...args) => fetch(...args),
): SendEmail | null {
	const { relayEmailApiKey, relayEmailUrl, emailFrom } = config;
	if (!relayEmailApiKey || !emailFrom) return null;
	return async ({ id, to, subject, text }) => {
		let status: number;
		try {
			const res = await fetchImpl(`${relayEmailUrl}/api/v1/send`, {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${relayEmailApiKey}`,
					'Content-Type': 'application/json',
					'Idempotency-Key': id,
				},
				body: JSON.stringify({ from: emailFrom, to, subject, text }),
				redirect: 'manual',
				signal: AbortSignal.timeout(10_000),
			});
			status = res.status;
		} catch {
			throw new Error('RelayEmail could not be reached');
		}
		if (status < 200 || status > 299) throw new Error(`RelayEmail answered ${status}`);
	};
}
