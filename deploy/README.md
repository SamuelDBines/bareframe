# bareframe site, Kubernetes (DigitalOcean)

Static site image: multi-stage `Dockerfile` at the repo root (same assembly as the former GitHub Pages pipeline via `scripts/finalize-pages.mjs`). Manifests live in `deploy/k8s/` and are applied with Kustomize, no GitOps.

## Cluster

- **Cluster:** `london-cluster` (DigitalOcean `lon1`)
- **Ingress:** ingress-nginx (`ingressClassName: nginx`), load balancer **159.89.249.41**
- **TLS:** cert-manager `ClusterIssuer` `letsencrypt-prod` (HTTP-01)

## DNS

Point these hostnames at the ingress load balancer (A record → `159.89.249.41`):

| Host | Purpose |
|------|---------|
| `bareframe.org` | Primary site |
| `www.bareframe.org` | 301 → `https://bareframe.org` |
| `bareframe.co.uk` | 301 → `https://bareframe.org` |
| `www.bareframe.co.uk` | 301 → `https://bareframe.org` |
| `designer.bareframe.org` | Bareframe Designer (canvas, projects, themes) |

MCP is served on the **same host** at `https://bareframe.org/mcp` (no extra DNS). Designer is at **`https://designer.bareframe.org`** with `/api` proxied on the same host for sign-in.

## API (GitHub sign-in)

The `api/` service handles first-party auth at `https://bareframe.org/api/*` (same origin as the static site). Image: `ghcr.io/samueldbines/bareframe/api`.

### GitHub OAuth App

Create a [GitHub OAuth App](https://github.com/settings/developers) (not a GitHub App):

| Field | Value |
|-------|--------|
| Homepage URL | `https://bareframe.org` (unchanged) |
| Authorization callback URL | `https://bareframe.org/api/auth/github/callback` (unchanged, do **not** add the Designer host) |

Session cookies use `Domain=.bareframe.org`, so sign-in from `designer.bareframe.org` (which proxies `/api` to the same API service) shares the session with `bareframe.org`. OAuth `returnTo` may be an absolute `https://designer.bareframe.org/#/…` URL after deploy.

Copy the **Client ID** and generate a **Client secret** for the Kubernetes secret below.

### Kubernetes secret `bareframe-api-env`

Cluster convention: an `<app>-env` Secret loaded with `envFrom` on the Deployment. Do **not** commit credentials.

Create the secret in namespace `bareframe`:

```bash
kubectl create secret generic bareframe-api-env -n bareframe \
  --from-literal=GITHUB_CLIENT_ID='...' \
  --from-literal=GITHUB_CLIENT_SECRET='...' \
  --from-literal=SESSION_SECRET='...' \
  --from-literal=DATABASE_URL='postgresql://bareframe:<password>@postgres.database.svc.cluster.local:5432/bareframe?sslmode=disable'
```

| Key | Description |
|-----|-------------|
| `GITHUB_CLIENT_ID` | OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | OAuth App client secret |
| `SESSION_SECRET` | Random string (32+ chars) for signing session and OAuth state cookies |
| `DATABASE_URL` | Postgres URL for the dedicated `bareframe` role/database |
| `STRIPE_SECRET_KEY` | (Optional) Stripe secret key for Pro Checkout and Customer Portal |
| `STRIPE_PRICE_ID` | (Optional) Stripe Price id for **Bareframe Pro at £20/month (GBP)**, must match customer-facing copy (`/api/billing/config` returns `£20/month`). Create the price in Stripe Dashboard; do not rely on legacy USD Team/Pro price ids. |
| `STRIPE_WEBHOOK_SECRET` | (Optional) Signing secret for `POST /api/billing/webhook` (starts with `whsec_`) |
| `TELEMETRY_URL` | (Optional) Product analytics ingest base URL, e.g. `https://t.bishop-co-tech.co.uk`. When unset, server telemetry is a no-op. |
| `TELEMETRY_SECRET` | (Optional) Site secret key (`sk_...`) for `POST /v1/signup`, `/v1/events`, and `/v1/logs`. Never commit; load from the same `bareframe-api-env` secret. |

`PUBLIC_URL` and `DESIGNER_PUBLIC_URL` are set on the Deployment manifest (`https://bareframe.org` and `https://designer.bareframe.org`), not in the secret.

### Stripe billing (Pro subscriptions)

Checkout (`POST /api/billing/checkout`) is enabled when `STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` are set. **Plan upgrades are applied by webhooks**, not at checkout time in the browser.

When **`STRIPE_SECRET_KEY` and `STRIPE_PRICE_ID` are both unset**, `GET /api/billing/config` returns `stripeEnabled: false` and `POST /api/billing/checkout` responds **503**. **Installed website capture stays on the free plan**; only **server URL crawl** and **sitemap import** require Pro (enforced by plan limits).

In the [Stripe Dashboard](https://dashboard.stripe.com/webhooks), add an endpoint:

| Field | Value |
|-------|--------|
| URL | `https://bareframe.org/api/billing/webhook` |
| Events | `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed` |

Paste the endpoint’s **Signing secret** into `STRIPE_WEBHOOK_SECRET` on the API Deployment. The API verifies the `Stripe-Signature` header against the **raw** request body.

Customer self-service cancellation and payment methods use `POST /api/billing/portal` (Stripe Customer Portal). Pro users see **Manage billing** on the projects page when they have a `stripe_customer_id`.

Manual Pro grants (no Stripe subscription on the user row) are **not** downgraded by subscription webhooks.

### Postgres

Shared in-cluster Postgres (**15**), service `postgres.database.svc.cluster.local:5432`, **SSL off**. Provision a dedicated role and database `bareframe` (not the superuser).

Example `DATABASE_URL` (password from your role setup):

`postgresql://bareframe:<password>@postgres.database.svc.cluster.local:5432/bareframe?sslmode=disable`

The API maps `sslmode=disable` to `ssl: false` for node-pg (libpq-style URLs are not interpreted automatically otherwise).

### Database migrations (Kubernetes Job)

Migrations are **not** run on API pod startup (same pattern as framekit). They are idempotent and applied via a one-off Job manifest kept **outside** the default kustomization: [`deploy/k8s/jobs/api-migrate-job.yaml`](k8s/jobs/api-migrate-job.yaml).

Run after first API deploy and whenever `api/src/db/migrations/` changes:

```bash
# Pin the Job image to the same tag as bareframe-api (e.g. sha from CI)
kubectl delete job bareframe-api-migrate -n bareframe --ignore-not-found
kubectl apply -f deploy/k8s/jobs/api-migrate-job.yaml
kubectl wait --for=condition=complete job/bareframe-api-migrate -n bareframe --timeout=120s
```

Local/docker: `docker compose up` runs a `migrate` one-shot service before the API.

### Local API + Postgres

```bash
cd api
docker compose up --build
# API on http://localhost:8080, health: curl -sf http://127.0.0.1:8080/api/healthz
```

For the Vite prototype, `pnpm dev` proxies `/api` to `http://127.0.0.1:8080` (override with `BAREFRAME_API_PROXY`).

### Fast import: app capture + sitemap

**New project → Live website**, free users can always type a URL. **Continue to website setup** mints a domain-bound capture token (ingestion-only, not a GitHub secret). Optional `data-screenshots="1"` on the script enables JPEG captures with password/payment fields redacted.

**App capture (MVP)**, project settings → **Create capture token** (scopes `capture:write`, `assets:upload`). Add the snippet to your product:

```html
<script
  src="https://bareframe.org/bareframe-capture.js"
  data-token="bf_proj_…"
  data-endpoint="https://bareframe.org/api/v1/capture/events"
  async
></script>
```

The script batches navigation events to `POST /api/v1/capture/events` (Bearer token, CORS enabled) and syncs an **App capture** canvas on the project. Plaintext tokens are returned once at creation; only a SHA-256 hash is stored.

**Sitemap import (Pro)**, from the journey app home, choose **Import sitemap**, or call:

`POST /api/projects/:projectId/sitemap-import` with `{ "url": "https://example.com", "baseVersion": 1 }`.

Resolves `robots.txt`, `sitemap.xml`, and sitemap indexes (SSRF-safe, size limits), creates screens from URLs, and links parent paths. For full-page screenshots and audits, use **Import URL** (`POST …/flow-maps`).

## MCP (agents)

The `mcp/` service exposes a **public read-only** MCP server at **`https://bareframe.org/mcp`**. Image: `ghcr.io/samueldbines/bareframe/mcp`.

Routing is on the main `bareframe.org` Ingress (`/mcp` → `bareframe-mcp` Service). Health check: `https://bareframe.org/mcp/healthz`.

No Kubernetes secret is required (no bearer tokens). Rate limits are configured on the Deployment via `BAREFRAME_MCP_RATE_MAX` and `BAREFRAME_MCP_RATE_WINDOW_MS`.

Docs: [`docs/MIGRATING-TO-BAREFRAME-REACT.md`](../docs/MIGRATING-TO-BAREFRAME-REACT.md) · site page `#/components/mcp`

## CI deploy

Workflow: [`.github/workflows/deploy-k8s.yml`](../.github/workflows/deploy-k8s.yml)

On push to `main` (and `workflow_dispatch`):

1. Build and push `ghcr.io/samueldbines/bareframe/site`, `ghcr.io/samueldbines/bareframe/designer`, `ghcr.io/samueldbines/bareframe/api`, and `ghcr.io/samueldbines/bareframe/mcp` with tags `sha-<7-char-commit>` and `latest`.
2. If the repo secret **`DIGITALOCEAN_ACCESS_TOKEN`** is set, deploy with `kubectl apply -k deploy/k8s` and wait for rollout of `bareframe-site`, `bareframe-designer`, `bareframe-api`, and `bareframe-mcp`.

If the secret is missing, the deploy job skips and **main stays green**; image build/push still runs.

### Required repository secret

| Secret | Description |
|--------|-------------|
| `DIGITALOCEAN_ACCESS_TOKEN` | DigitalOcean API token with read access to Kubernetes (used by `doctl kubernetes cluster kubeconfig save london-cluster`) |

## Manual deploy

```bash
# Authenticate to the cluster
doctl auth init -t "$DIGITALOCEAN_ACCESS_TOKEN"
doctl kubernetes cluster kubeconfig save london-cluster

# Optional: pin image tag (default in kustomization is :latest)
cd deploy/k8s
kustomize edit set image ghcr.io/samueldbines/bareframe/site=ghcr.io/samueldbines/bareframe/site:sha-<commit>

kubectl apply -k deploy/k8s
kubectl rollout status deployment/bareframe-site -n bareframe --timeout=180s
kubectl rollout status deployment/bareframe-designer -n bareframe --timeout=180s
kubectl rollout status deployment/bareframe-api -n bareframe --timeout=180s
kubectl rollout status deployment/bareframe-mcp -n bareframe --timeout=180s
```

Preview rendered manifests without applying:

```bash
kubectl kustomize deploy/k8s
# or: kustomize build deploy/k8s
```

## Container image (GHCR)

- **Image:** `ghcr.io/samueldbines/bareframe/site`
- **Tags:** `latest`, `sha-<short-git-sha>` (e.g. `sha-a1b2c3d`)

Designer static app:

- **Image:** `ghcr.io/samueldbines/bareframe/designer`
- **Tags:** `latest`, `sha-<short-git-sha>`

### Make the package public

If GitHub creates the container package as **private** after the first push:

1. Open [GitHub Packages](https://github.com/users/SamuelDBines/packages) (or the package page for `bareframe/site`).
2. **Package settings** → **Change visibility** → **Public**.

Public images do not need an `imagePullSecret`. If you keep the package private, create a `ghcr-pull` secret in the `bareframe` namespace and uncomment the optional `imagePullSecrets` block in `deployment.yaml`.

## Local image smoke test

```bash
docker build -t bareframe-site:local .
docker run --rm -p 8080:8080 bareframe-site:local
curl -sf http://127.0.0.1:8080/healthz
curl -sfI http://127.0.0.1:8080/ | head
curl -sfI http://127.0.0.1:8080/legacy/button/ | head
```
