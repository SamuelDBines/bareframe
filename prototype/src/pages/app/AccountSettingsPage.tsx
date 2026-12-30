import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { SignInButton } from '../../components/SignInButton';
import { ThemeSwitcher } from '../../components/ThemeSwitcher';
import {
	createAccountToken,
	listAccountTokens,
	revokeAccountToken,
	type AccountTokenSummary,
} from '../../app/accountApi';

export function AccountSettingsPage() {
	const { user, status } = useAuth();
	const [accountTokens, setAccountTokens] = useState<AccountTokenSummary[]>([]);
	const [mintedToken, setMintedToken] = useState<string | null>(null);
	const [tokenBusy, setTokenBusy] = useState(false);

	const studioUrl =
		typeof window !== 'undefined'
			? `${window.location.origin}/mcp/studio`
			: 'https://bareframe.org/mcp/studio';

	useEffect(() => {
		if (status !== 'authenticated') return;
		listAccountTokens()
			.then(setAccountTokens)
			.catch(() => undefined);
	}, [status]);

	if (status === 'loading') {
		return (
			<div className="bx-page app-home" aria-busy="true">
				<p className="auth-muted">Loading account…</p>
			</div>
		);
	}

	if (status !== 'authenticated' || !user) {
		return (
			<div className="bx-page app-home">
				<h1>Account settings</h1>
				<p>Sign in to connect your AI and see your account. It’s free.</p>
				<SignInButton next="/app/settings" className="btn btn-primary" />
			</div>
		);
	}

	return (
		<div className="bx-page account-settings" data-testid="account-settings-page">
			<header className="app-home__head">
				<div>
					<h1>Account settings</h1>
					<p>Signed in with {user.github === false ? 'your email' : 'GitHub'}. Display preferences for this browser.</p>
				</div>
				<Link to="/app" className="btn btn-secondary">
					← Projects
				</Link>
			</header>

			<div className="account-settings__grid">
				<section className="card">
					<h2>Profile</h2>
					<dl className="account-settings__dl">
						{user.github === false ? null : (
							<div>
								<dt>GitHub</dt>
								<dd>{user.login}</dd>
							</div>
						)}
						{user.name ? (
							<div>
								<dt>Name</dt>
								<dd>{user.name}</dd>
							</div>
						) : null}
						{user.email ? (
							<div>
								<dt>Email</dt>
								<dd>{user.email}</dd>
							</div>
						) : null}
					</dl>
					{user.github === false ? null : (
						<p className="bx-hint">Profile fields come from GitHub and are not editable here.</p>
					)}
				</section>

				<section className="card account-settings__mcp" data-testid="account-mcp-tokens">
					<h2>Connect your AI</h2>
					<p className="bx-hint">
						Make a token, then add Bareframe to Claude, Cursor or another AI tool. It can design pages, link them and check
						your journeys. <Link to="/components/mcp">How to connect</Link>
					</p>
					<button
						type="button"
						className="btn btn-primary btn-sm"
						disabled={tokenBusy}
						data-testid="create-account-mcp-token"
						onClick={() => {
							setTokenBusy(true);
							void createAccountToken('MCP assistant')
								.then((t) => {
									setMintedToken(t.token);
									return listAccountTokens();
								})
								.then(setAccountTokens)
								.finally(() => setTokenBusy(false));
						}}
					>
						Make a token
					</button>
					{mintedToken ? (
						<p className="bx-notice" role="status">
							Copy this token now. It won’t be shown again: <code>{mintedToken}</code>
						</p>
					) : null}
					<h3 style={{ marginTop: '1rem' }}>MCP config</h3>
					<pre className="code-block" data-testid="account-mcp-snippet">
						{`{
  "mcpServers": {
    "bareframe-studio": {
      "type": "http",
      "url": "${studioUrl}",
      "headers": {
        "Authorization": "Bearer ${mintedToken ?? 'bf_acc_<paste token>'}"
      }
    }
  }
}`}
					</pre>
					<ul className="account-settings__token-list">
						{accountTokens.map((t) => (
							<li key={t.id}>
								<span>{t.name}</span>
								<code>{t.token_prefix}</code>
								<button
									type="button"
									className="btn btn-ghost btn-sm"
									disabled={tokenBusy || Boolean(t.revoked_at)}
									onClick={() => {
										setTokenBusy(true);
										void revokeAccountToken(t.id)
											.then(() => listAccountTokens())
											.then(setAccountTokens)
											.finally(() => setTokenBusy(false));
									}}
								>
									Revoke
								</button>
							</li>
						))}
					</ul>
				</section>

				<section className="card">
					<h2>Appearance</h2>
					<p className="bx-hint">Theme is saved locally in this browser.</p>
					<ThemeSwitcher />
				</section>
			</div>
		</div>
	);
}
