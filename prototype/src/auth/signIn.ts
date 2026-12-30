import { apiFail } from '../app/apiError';
import { githubAuthReturnTo } from '../sites/urls';

export function githubSignInUrl(returnTo?: string): string {
	const target =
		returnTo ??
		githubAuthReturnTo(
			typeof window !== 'undefined'
				? window.location.hash.replace(/^#/, '') || '/'
				: '/',
		);
	const q = new URLSearchParams({ returnTo: target });
	return `/api/auth/github?${q}`;
}

/** The sign-in page, which comes back to `next` afterwards. */
export function signInPath(next: string): string {
	return `/sign-in?${new URLSearchParams({ next })}`;
}

/** Where to go after signing in: only ever a page of this site. */
export function nextPath(search: string): string {
	const next = new URLSearchParams(search).get('next');
	return next && /^\/(?![/\\])/.test(next) ? next : '/app';
}

async function post(path: string, body: unknown): Promise<void> {
	const res = await fetch(path, {
		method: 'POST',
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	});
	if (!res.ok) await apiFail(res, 'Something went wrong. Please try again.');
}

export const sendEmailCode = (email: string) => post('/api/auth/email/code', { email });
export const checkEmailCode = (email: string, code: string) => post('/api/auth/email/verify', { email, code });
