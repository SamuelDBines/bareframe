import { useEffect, useRef } from 'react';
import { SignInButton } from './SignInButton';

type Props = { title: string; children: string; next: string; onClose: () => void };

/** For the few things that need an account. Says why, and brings people back to the same project. */
export function SignInForDialog({ title, children, next, onClose }: Props) {
	const cancel = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		const opener = document.activeElement as HTMLElement | null;
		cancel.current?.focus();
		return () => opener?.focus();
	}, []);
	return (
		<div className="bx-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div
				className="bx-dialog"
				role="dialog"
				aria-modal="true"
				aria-labelledby="sign-in-for-title"
				aria-describedby="sign-in-for-why"
				data-testid="sign-in-for"
				onKeyDown={(e) => e.key === 'Escape' && onClose()}
			>
				<div className="bx-dialog__head">
					<h2 id="sign-in-for-title">{title}</h2>
				</div>
				<p id="sign-in-for-why">{children}</p>
				<div className="bx-dialog__actions">
					<button ref={cancel} type="button" className="btn btn-secondary" onClick={onClose}>
						Not now
					</button>
					<SignInButton next={next} className="btn btn-primary" />
				</div>
			</div>
		</div>
	);
}
