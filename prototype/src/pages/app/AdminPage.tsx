import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
	getAdminOverview,
	listAdminAccounts,
	setAccountSuspended,
	type AdminAccount,
	type AdminOverview,
} from '../../app/adminApi';
import { ApiError, friendlyError } from '../../app/apiError';
import { useAuth } from '../../auth/AuthContext';

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Europe/London' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/London' });
const showDate = (value: string | null) => (value ? dateFormat.format(new Date(value)) : 'Never');

/** The owner's panel. The API decides who may see it; everyone else is told the page doesn't exist. */
export function AdminPage() {
	const { status } = useAuth();
	const [overview, setOverview] = useState<AdminOverview | null>(null);
	const [accounts, setAccounts] = useState<AdminAccount[]>([]);
	const [next, setNext] = useState<number | null>(null);
	const [problem, setProblem] = useState<unknown>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [suspending, setSuspending] = useState<AdminAccount | null>(null);

	const load = useCallback(async () => {
		try {
			const [newOverview, page] = await Promise.all([getAdminOverview(), listAdminAccounts()]);
			setOverview(newOverview);
			setAccounts(page.accounts);
			setNext(page.next);
			setProblem(null);
		} catch (e) {
			setProblem(e);
		}
	}, []);

	useEffect(() => {
		if (status !== 'loading') void load();
	}, [status, load]);

	async function loadMore() {
		if (!next) return;
		setBusy(true);
		setNotice(null);
		try {
			const page = await listAdminAccounts(next);
			setAccounts((current) => [...current, ...page.accounts]);
			setNext(page.next);
		} catch (e) {
			setNotice(friendlyError(e, 'Could not load more accounts.'));
		} finally {
			setBusy(false);
		}
	}

	/** Changes the row in place, so a long list keeps its position. */
	async function change(account: AdminAccount, suspend: boolean, confirm?: string) {
		await setAccountSuspended(account.id, suspend, confirm);
		const suspendedAt = suspend ? new Date().toISOString() : null;
		setAccounts((current) => current.map((a) => (a.id === account.id ? { ...a, suspendedAt } : a)));
		setNotice(suspend ? `${account.login} is suspended.` : `${account.login} is restored.`);
		await getAdminOverview().then(setOverview, () => undefined);
	}

	async function restore(account: AdminAccount) {
		setBusy(true);
		setNotice(null);
		try {
			await change(account, false);
		} catch (e) {
			setNotice(friendlyError(e, 'Could not restore the account.'));
		} finally {
			setBusy(false);
		}
	}

	if (problem instanceof ApiError && problem.status === 404) {
		return (
			<div className="bx-page app-home" data-testid="admin-not-found">
				<h1>Page not found</h1>
				<p>
					<Link to="/">Go to the home page</Link>
				</p>
			</div>
		);
	}
	if (problem) {
		return (
			<div className="bx-page app-home">
				<h1>Admin</h1>
				<p role="alert">{friendlyError(problem)}</p>
				<button type="button" className="btn btn-secondary" onClick={() => void load()}>
					Try again
				</button>
			</div>
		);
	}
	if (!overview) {
		return (
			<div className="bx-page app-home" aria-busy="true">
				<p className="auth-muted">Loading…</p>
			</div>
		);
	}

	const totals = [
		{ label: 'All accounts', value: overview.totals.total },
		{ label: 'New today', value: overview.totals.today },
		{ label: 'New in 7 days', value: overview.totals.last7Days },
		{ label: 'New in 30 days', value: overview.totals.last30Days },
	];

	return (
		<div className="bx-page admin" data-testid="admin-page">
			<h1>Admin</h1>
			<dl className="admin__totals">
				{totals.map((t) => (
					<div key={t.label} className="card">
						<dt>{t.label}</dt>
						<dd>{t.value}</dd>
					</div>
				))}
			</dl>

			<h2>Accounts</h2>
			<p role="status" className="admin__notice">
				{notice}
			</p>
			<div className="table-wrap" tabIndex={0} role="region" aria-label="Accounts, newest first">
				<table className="props-table admin__table">
					<thead>
						<tr>
							<th scope="col">Account</th>
							<th scope="col">Signed up</th>
							<th scope="col">Last seen</th>
							<th scope="col">Used it</th>
							<th scope="col">Designs</th>
							<th scope="col">Last use</th>
							<th scope="col">Plan</th>
							<th scope="col">Access</th>
						</tr>
					</thead>
					<tbody>
						{accounts.map((a) => (
							<tr key={a.id} data-testid={`admin-account-${a.login}`}>
								<th scope="row">
									{a.name ?? a.login}
									<span>{a.name ? `${a.login} · ` : ''}{a.email ?? 'No email'}</span>
								</th>
								<td>{showDate(a.createdAt)}</td>
								<td>{showDate(a.lastSeenAt)}</td>
								<td>{a.used ? 'Yes' : 'No'}</td>
								<td>{a.designs}</td>
								<td>{showDate(a.lastUsedAt)}</td>
								<td className="admin__plan">{a.plan}</td>
								<td>
									{a.suspendedAt ? (
										<>
											<span className="badge-pill">Suspended</span>{' '}
											<button
												type="button"
												className="btn btn-secondary btn-sm"
												aria-label={`Restore ${a.login}`}
												disabled={busy}
												onClick={() => void restore(a)}
											>
												Restore
											</button>
										</>
									) : a.isAdmin ? (
										<span className="badge-pill">Admin</span>
									) : (
										<button
											type="button"
											className="btn btn-ghost btn-sm"
											aria-label={`Suspend ${a.login}`}
											disabled={busy}
											onClick={() => {
												setNotice(null);
												setSuspending(a);
											}}
										>
											Suspend
										</button>
									)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			{next ? (
				<button type="button" className="btn btn-secondary admin__more" disabled={busy} onClick={() => void loadMore()}>
					Show more
				</button>
			) : null}
			<p className="bx-hint">“Used it” means they changed a design after making it. Dates are London time.</p>

			<h2>Suspensions</h2>
			{overview.actions.length ? (
				<ul className="admin__log">
					{overview.actions.map((a) => (
						<li key={a.id}>
							<strong>{a.admin}</strong> {a.action === 'suspend' ? 'suspended' : 'restored'} <strong>{a.account}</strong>
							<time dateTime={a.createdAt}>{timeFormat.format(new Date(a.createdAt))}</time>
						</li>
					))}
				</ul>
			) : (
				<p className="bx-hint">No account has been suspended.</p>
			)}

			{suspending ? (
				<SuspendDialog
					account={suspending}
					onClose={() => setSuspending(null)}
					onConfirm={(typed) => change(suspending, true, typed).then(() => setSuspending(null))}
				/>
			) : null}
		</div>
	);
}

function SuspendDialog({
	account,
	onConfirm,
	onClose,
}: {
	account: AdminAccount;
	onConfirm: (typed: string) => Promise<void>;
	onClose: () => void;
}) {
	const [typed, setTyped] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const opener = document.activeElement as HTMLElement | null;
		input.current?.focus();
		return () => opener?.focus();
	}, []);

	async function submit(e: React.FormEvent) {
		e.preventDefault();
		if (typed.trim() !== account.login) {
			setError(`Type ${account.login} to confirm.`);
			input.current?.focus();
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await onConfirm(typed.trim());
		} catch (err) {
			setError(friendlyError(err, 'Could not suspend the account.'));
			setBusy(false);
		}
	}

	return (
		<div className="bx-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
			<form
				className="bx-dialog new-project"
				role="dialog"
				aria-modal="true"
				aria-labelledby="suspend-title"
				aria-describedby="suspend-what"
				noValidate
				onSubmit={(e) => void submit(e)}
				onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}
			>
				<div className="bx-dialog__head">
					<h2 id="suspend-title">Suspend {account.login}?</h2>
				</div>
				<p id="suspend-what">
					They are signed out and can’t sign back in. Their API tokens and shared links stop working. Nothing is deleted, and
					you can restore the account later.
				</p>
				<label className="field">
					<span>Type {account.login} to confirm</span>
					<input
						ref={input}
						value={typed}
						autoComplete="off"
						autoCapitalize="none"
						spellCheck={false}
						aria-invalid={error ? true : undefined}
						aria-describedby={error ? 'suspend-error' : undefined}
						onChange={(e) => {
							setTyped(e.target.value);
							setError(null);
						}}
					/>
				</label>
				{error ? (
					<p className="new-project__error" id="suspend-error" role="alert">
						{error}
					</p>
				) : null}
				<div className="bx-dialog__actions">
					<button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>
						Cancel
					</button>
					<button type="submit" className="btn btn-primary" disabled={busy}>
						{busy ? 'Suspending…' : 'Suspend account'}
					</button>
				</div>
			</form>
		</div>
	);
}
