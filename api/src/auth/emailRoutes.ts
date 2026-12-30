import { createHmac, randomInt } from 'node:crypto';
import { Hono, type Context } from 'hono';
import type pg from 'pg';
import type { Config } from '../config.js';
import { addLoginCode, findOrCreateEmailUser, useLoginCode } from '../db/loginCodes.js';
import type { UserRow } from '../db/index.js';
import type { SendEmail } from '../email/client.js';
import type { TelemetryClient } from '../telemetry/client.js';

type Deps = {
	pool: pg.Pool;
	config: Config;
	sendEmail: SendEmail | null;
	telemetry: TelemetryClient;
	startSession: (c: Context, user: UserRow) => Promise<void>;
};

function readEmail(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const email = value.trim().toLowerCase();
	return email.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]+$/.test(email) ? email : null;
}

/** Sign up or in with a six-digit code sent by email. The two are the same step: a new email makes an account. */
export function createEmailAuthRouter({ pool, config, sendEmail, telemetry, startSession }: Deps) {
	const router = new Hono();
	const keyed = (value: string) => createHmac('sha256', config.sessionSecret).update(value).digest('hex');

	/** Asking for JSON keeps forms on other sites from posting here. */
	const readBody = async (c: Context) =>
		c.req.header('content-type')?.toLowerCase().startsWith('application/json')
			? ((await c.req.json().catch(() => null)) as { email?: unknown; code?: unknown } | null)
			: null;

	router.post('/auth/email/code', async (c) => {
		if (!sendEmail) return c.json({ error: 'email_off', message: 'Email sign-in is not available.' }, 404);
		const email = readEmail((await readBody(c))?.email);
		if (!email) return c.json({ error: 'bad_email', message: 'Enter a full email address, such as name@example.com.' }, 400);

		const code = String(randomInt(1_000_000)).padStart(6, '0');
		const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
		const id = await addLoginCode(pool, {
			email,
			codeHash: keyed(`code:${email}:${code}`),
			ipHash: keyed(`ip:${ip}`),
		});
		if (!id) {
			return c.json({ error: 'too_many', message: 'Too many codes asked for. Wait a little, then try again.' }, 429);
		}
		try {
			await sendEmail({
				id: `bareframe-login-${id}-${keyed(`send:${id}:${code}`).slice(0, 12)}`,
				to: email,
				subject: `${code} is your Bareframe code`,
				text: `Your Bareframe sign-in code is ${code}\n\nIt works once, for the next 10 minutes. Don’t share it with anyone.\n\nIf you didn’t ask for this, you can ignore it.\n`,
			});
		} catch (err) {
			console.error('Sign-in code not sent:', err instanceof Error ? err.message : 'unknown error');
			return c.json({ error: 'not_sent', message: 'We couldn’t send the email. Please try again in a minute.' }, 502);
		}
		// The same answer whether or not there is an account.
		return c.json({ ok: true });
	});

	router.post('/auth/email/verify', async (c) => {
		const body = await readBody(c);
		const email = readEmail(body?.email);
		const code = typeof body?.code === 'string' ? body.code.replace(/\s/g, '') : '';
		const wrong = () =>
			c.json({ error: 'wrong_code', message: 'That code is wrong or has expired. Check it, or ask for a new one.' }, 400);
		if (!email || !/^\d{6}$/.test(code)) return wrong();
		if (!(await useLoginCode(pool, email, keyed(`code:${email}:${code}`)))) return wrong();

		const { user, created } = await findOrCreateEmailUser(pool, email);
		if (user.suspended_at) return c.json({ error: 'suspended', message: 'This account is suspended.' }, 403);
		await startSession(c, user);
		if (created) telemetry.trackSignup('email', { path: '/signup', plan: 'free' });
		else telemetry.trackEvent('login', { method: 'email' }, '/sign-in');
		return c.json({ ok: true });
	});

	return router;
}
