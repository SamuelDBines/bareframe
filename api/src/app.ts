import { Hono, type Context } from 'hono';
import type pg from 'pg';
import type { Config } from './config.js';
import type { GitHubClient } from './auth/github.js';
import {
	clearOAuthStateCookie,
	clearSessionCookie,
	cookieSettingsFromPublicUrl,
	readOAuthStateCookie,
	readSignedCookie,
	SESSION_COOKIE,
	setOAuthStateCookie,
	setSessionCookie,
} from './auth/cookies.js';
import { randomToken, hashToken } from './auth/crypto.js';
import {
	githubAuthorizeUrl,
	GITHUB_INSTALL_LIST_SCOPES,
	GITHUB_SIGNIN_SCOPES,
} from './auth/github.js';
import { createGitHubInstallRouter } from './github/routes.js';
import { isSafeReturnTo, normalizeReturnTo, resolvePostAuthRedirect } from './auth/returnTo.js';
import {
	createSession,
	deleteExpiredSessions,
	deleteSessionByTokenHash,
	findUserBySessionToken,
	toPublicUser,
	upsertUser,
	type UserRow,
} from './db/index.js';
import { createProjectsRouter } from './projects/routes.js';
import { createFlowMapRouter } from './flow-map/routes.js';
import { createInternalWorkerRouter } from './internal/routes.js';
import { createPackagesRouter } from './packages/routes.js';
import { createReviewsRouter, createPublicShareRouter } from './reviews/routes.js';
import { createFlowGenerationRouter } from './flow-gen/routes.js';
import { createDesignGenerationRouter } from './design-gen/routes.js';
import { createTemplatesRouter } from './templates/routes.js';
import { createBillingRouter, registerStripeWebhookRoute } from './billing/routes.js';
import { createFigmaRouter } from './figma/routes.js';
import { createPublicToolsRouter } from './public/check-url.js';
import { createCaptureRouter } from './capture/routes.js';
import { createWebsiteCaptureRouter } from './capture/setup-routes.js';
import { createSitemapRouter } from './sitemap/routes.js';
import { createAccountRouter } from './account/routes.js';
import { createAdminRouter } from './admin/routes.js';
import { createEmailAuthRouter } from './auth/emailRoutes.js';
import { createEmailSender } from './email/client.js';
import { createNotesRouter } from './notes/routes.js';
import { createCaptureFlowRouter } from './capture/flow-routes.js';
import { createTelemetryClient } from './telemetry/client.js';
import { registerTelemetryMiddleware } from './telemetry/middleware.js';

export type AppDeps = {
	config: Config;
	pool: pg.Pool;
	github: GitHubClient;
};

export function createApp(deps: AppDeps): Hono {
	const { config, pool, github } = deps;
	const telemetry = createTelemetryClient(config);
	const cookieSettings = cookieSettingsFromPublicUrl(config.publicUrl);
	const sendEmail = createEmailSender(config);
	const app = new Hono();

	const startSession = async (c: Context, user: UserRow, append = false) => {
		const sessionToken = randomToken(32);
		const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
		await createSession(pool, user.id, hashToken(sessionToken), expiresAt);
		await deleteExpiredSessions(pool);
		setSessionCookie(c, sessionToken, config.sessionSecret, cookieSettings, append);
	};

	registerTelemetryMiddleware(app, telemetry);

	app.get('/api/healthz', (c) => c.text('ok'));

	registerStripeWebhookRoute(app, pool, config, telemetry);

	app.get('/api/auth/github', (c) => {
		const returnTo = normalizeReturnTo(c.req.query('returnTo'), config.designerPublicUrl, config.publicUrl);
		const state = randomToken(16);
		setOAuthStateCookie(c, { state, returnTo, purpose: 'signin', test: c.req.query('test') === '1' }, config.sessionSecret, cookieSettings);

		const redirectUri = `${config.publicUrl}/api/auth/github/callback`;
		const url = githubAuthorizeUrl(config.githubClientId, redirectUri, state, GITHUB_SIGNIN_SCOPES);
		return c.redirect(url, 302);
	});

	app.get('/api/auth/github/install', (c) => {
		const returnTo = normalizeReturnTo(c.req.query('returnTo'), config.designerPublicUrl, config.publicUrl);
		const state = randomToken(16);
		setOAuthStateCookie(c, { state, returnTo, purpose: 'install' }, config.sessionSecret, cookieSettings);
		const redirectUri = `${config.publicUrl}/api/auth/github/callback`;
		const url = githubAuthorizeUrl(
			config.githubClientId,
			redirectUri,
			state,
			GITHUB_INSTALL_LIST_SCOPES,
		);
		return c.redirect(url, 302);
	});

	app.get('/api/auth/github/callback', async (c) => {
		const code = c.req.query('code');
		const stateParam = c.req.query('state');
		const stored = readOAuthStateCookie(c, config.sessionSecret);

		if (!code || !stateParam || !stored || stored.state !== stateParam) {
			clearOAuthStateCookie(c, cookieSettings);
			return c.text('Invalid OAuth state', 400);
		}

		const returnTo = isSafeReturnTo(stored.returnTo, config.designerPublicUrl, config.publicUrl)
			? stored.returnTo
			: '/';
		const redirectUri = `${config.publicUrl}/api/auth/github/callback`;

		try {
			const accessToken = await github.exchangeCode(code, redirectUri);
			const ghUser = await github.fetchUser(accessToken);

			const { user, created } = await upsertUser(pool, {
				githubId: ghUser.id,
				login: ghUser.login,
				name: ghUser.name,
				avatarUrl: ghUser.avatar_url,
				email: ghUser.email,
				emailVerified: ghUser.emailVerified,
			});

			if (user.suspended_at) {
				clearOAuthStateCookie(c, cookieSettings);
				return c.text('This account is suspended.', 403);
			}

			if (stored.purpose === 'install') {
				await pool.query(
					`UPDATE users SET github_oauth_access_token = $2, github_oauth_scopes = $3, github_oauth_updated_at = NOW() WHERE id = $1`,
					[user.id, accessToken, GITHUB_INSTALL_LIST_SCOPES],
				);
			}

			clearOAuthStateCookie(c, cookieSettings);
			await startSession(c, user, true);

			// Counted only once the person is signed in. Connecting GitHub from the app is not a login.
			const props = stored.test ? { test: true, own: true } : {};
			if (created) {
				telemetry.trackSignup('github', { path: '/signup', plan: 'free', props });
			} else if (stored.purpose !== 'install') {
				telemetry.trackEvent('login', { method: 'github', ...props }, '/sign-in');
			}

			return c.redirect(resolvePostAuthRedirect(config.publicUrl, returnTo), 302);
		} catch (err) {
			console.error('OAuth callback error', err);
			return c.text('Authentication failed', 500);
		}
	});

	app.get('/api/me', async (c) => {
		const llmConfigured =
			config.llmAdapter === 'openai_compatible' &&
			Boolean(config.llmApiKey && config.llmBaseUrl && config.llmModel);
		// `ai` shows the AI check in the app; it needs a Claude key.
		const ai = Boolean(config.anthropicApiKey) || config.llmAdapter === 'fixture';
		const features = { ai, llm: llmConfigured, emailSignIn: Boolean(sendEmail) };
		const token = readSignedCookie(c, SESSION_COOKIE, config.sessionSecret);
		if (!token) return c.json({ user: null, features });

		const user = await findUserBySessionToken(pool, hashToken(token));
		if (!user) return c.json({ user: null, features });

		return c.json({ user: toPublicUser(user), features });
	});

	app.post('/api/auth/logout', async (c) => {
		const token = readSignedCookie(c, SESSION_COOKIE, config.sessionSecret);
		if (token) {
			await deleteSessionByTokenHash(pool, hashToken(token));
		}
		clearSessionCookie(c, cookieSettings);
		return c.json({ ok: true });
	});

	app.route('/api', createEmailAuthRouter({ pool, config, sendEmail, telemetry, startSession }));
	app.route('/api', createAdminRouter(pool, config));
	app.route('/api', createPublicShareRouter(pool));
	app.route('/api', createPublicToolsRouter(pool));
	app.route('/api', createInternalWorkerRouter(pool, config));
	app.route('/api', createAccountRouter(pool, config));
	app.route('/api', createProjectsRouter(pool, config));
	app.route('/api', createNotesRouter(pool, config));
	app.route('/api', createCaptureFlowRouter(pool, config));
	app.route('/api', createFlowMapRouter(pool, config));
	app.route('/api', createPackagesRouter(pool, config));
	app.route('/api', createReviewsRouter(pool, config));
	app.route('/api', createFlowGenerationRouter(pool, config));
	app.route('/api', createDesignGenerationRouter(pool, config));
	app.route('/api', createTemplatesRouter(pool, config));
	app.route('/api', createBillingRouter(pool, config));
	app.route('/api', createFigmaRouter(pool, config));
	app.route('/api', createSitemapRouter(pool, config));
	app.route('/api/v1', createCaptureRouter(pool, config));
	app.route('/api', createWebsiteCaptureRouter(pool, config));
	app.route('/api', createGitHubInstallRouter(pool, config));

	return app;
}
