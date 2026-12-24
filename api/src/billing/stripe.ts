import type { Config } from '../config.js';

export async function createBillingPortalSession(config: Config, stripeCustomerId: string) {
  if (!config.stripeSecretKey) {
    return { disabled: true as const, message: 'Stripe is not configured on this deployment.' };
  }
  const returnUrl = `${config.publicUrl}/#/app`;

  const params = new URLSearchParams({
    customer: stripeCustomerId,
    return_url: returnUrl,
  });

  const res = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.stripeSecretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params,
  });
  const text = await res.text();
  if (!res.ok) {
    return {
      disabled: true as const,
      message: `Stripe portal failed (${res.status}): ${text.slice(0, 240)}`,
    };
  }
  const session = JSON.parse(text) as { url?: string };
  if (!session.url) {
    return { disabled: true as const, message: 'Stripe did not return a portal URL.' };
  }
  return { disabled: false as const, portalUrl: session.url };
}
