import { useEffect, useRef, useState, type FormEvent } from 'react';
import { checkEmailCode, sendEmailCode } from '../auth/signIn';

/** Sign up or in with a code sent by email: first the address, then the code. */
export function EmailSignIn({ onSignedIn }: { onSignedIn: () => void | Promise<void> }) {
	const [email, setEmail] = useState('');
	const [code, setCode] = useState('');
	const [sent, setSent] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const codeRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (sent) codeRef.current?.focus();
	}, [sent]);

	const run = async (work: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			await work();
		} catch (e) {
			setError(e instanceof Error && e.name === 'ApiError' ? e.message : 'We couldn’t reach Bareframe. Check your connection and try again.');
		} finally {
			setBusy(false);
		}
	};

	const send = () =>
		run(async () => {
			await sendEmailCode(email);
			setCode('');
			if (sent) setNotice('We’ve sent a new code. The old one no longer works.');
			setSent(true);
		});

	const onSubmit = (e: FormEvent) => {
		e.preventDefault();
		if (busy) return;
		void (sent
			? run(async () => {
					await checkEmailCode(email, code);
					await onSignedIn();
				})
			: send());
	};

	return (
		<form className="email-sign-in" onSubmit={onSubmit} data-testid="email-sign-in">
			{sent ? (
				<>
					<p>
						We’ve sent a six-digit code to <strong>{email.trim()}</strong>. It works for 10 minutes.
					</p>
					<label className="bx-field">
						<span>Code</span>
						<input
							ref={codeRef}
							className="bx-input"
							value={code}
							onChange={(e) => setCode(e.target.value)}
							inputMode="numeric"
							autoComplete="one-time-code"
							maxLength={9}
							required
							aria-invalid={error ? true : undefined}
							aria-describedby="email-sign-in-message"
						/>
					</label>
				</>
			) : (
				<label className="bx-field">
					<span>Email</span>
					<input
						className="bx-input"
						type="email"
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						autoComplete="email"
						maxLength={254}
						required
						aria-invalid={error ? true : undefined}
						aria-describedby="email-sign-in-message"
					/>
				</label>
			)}
			<p id="email-sign-in-message" className="email-sign-in__message" role="status" data-error={error ? '' : undefined}>
				{error ?? notice}
			</p>
			<button type="submit" className="btn btn-primary btn-lg auth-card__cta" disabled={busy}>
				{sent ? 'Continue' : 'Email me a code'}
			</button>
			{sent ? (
				<div className="email-sign-in__again">
					<button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => void send()}>
						Send a new code
					</button>
					<button
						type="button"
						className="btn btn-ghost btn-sm"
						disabled={busy}
						onClick={() => {
							setSent(false);
							setError(null);
							setNotice(null);
						}}
					>
						Change email
					</button>
				</div>
			) : null}
		</form>
	);
}
