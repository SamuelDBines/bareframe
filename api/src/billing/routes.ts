import { Hono } from 'hono';
import type pg from 'pg';
import type { Config } from '../config.js';
import { createProjectAuthMiddleware, getActor } from '../projects/auth.js';
import { getUserBillingRow } from './db.js';
import { createBillingPortalSession } from './stripe.js';
import { handleStripeWebhook } from './webhook.js';
import type { TelemetryClient } from '../telemetry/client.js';

export function createBillingRouter(pool: pg.Pool, config: Config) {
  const auth = createProjectAuthMiddleware(pool, config);
  const router = new Hono();

  // Bareframe is free, so there is no checkout. Anyone who subscribed before can still reach
  // Stripe's own page to cancel or download invoices.
  router.post('/billing/portal', auth, async (c) => {
    const actor = getActor(c);
    if (actor.kind === 'token') return c.json({ error: 'Forbidden' }, 403);
    const billing = await getUserBillingRow(pool, actor.userId);
    if (!billing?.stripe_customer_id) {
      return c.json(
        {
          error: 'no_stripe_customer',
          message: 'Billing is managed outside Stripe for this account, or you have not subscribed yet.',
        },
        400,
      );
    }
    const portal = await createBillingPortalSession(config, billing.stripe_customer_id);
    if (portal.disabled) {
      return c.json(portal, 503);
    }
    return c.json(portal);
  });

  return router;
}

/** Mount on the root app so Stripe hits a public route (no session middleware). */
export function registerStripeWebhookRoute(
	app: import('hono').Hono,
	pool: pg.Pool,
	config: Config,
	telemetry: TelemetryClient,
) {
	app.post('/api/billing/webhook', async (c) => {
		const rawBody = await c.req.text();
		const signature = c.req.header('stripe-signature');
		const result = await handleStripeWebhook(pool, config, telemetry, rawBody, signature);
		return c.json(result.body, result.status as 200 | 400 | 500 | 503);
	});
}
