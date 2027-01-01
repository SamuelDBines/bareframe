import type pg from 'pg';
import { normalizeUserId } from '../db/normalize.js';

/**
 * Bareframe is free and everyone gets the same. These caps only stop runaway use: projects and
 * pages are far above normal, and the monthly ones bound what AI calls can cost.
 */
export const LIMITS = {
  maxProjects: 200,
  maxScreensPerProject: 200,
  maxAiReviewsPerMonth: 50,
  /** "Describe your product" flow generations, including regenerate and refine. */
  maxFlowGenerationsPerMonth: 30,
  /** AI screen designs (one per screen and device). */
  maxScreenDesignsPerMonth: 300,
};

export async function countUserProjects(pool: pg.Pool | pg.PoolClient, userId: number): Promise<number> {
  const { rows } = await pool.query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM projects WHERE owner_user_id = $1`,
    [userId],
  );
  return Number(rows[0]?.count ?? 0);
}

export function countScreensInDocument(document: { project?: { frames?: unknown[] } }): number {
  return document.project?.frames?.length ?? 0;
}

export async function getReviewUsage(pool: pg.Pool, userId: number) {
  const { rows } = await pool.query<{ ai_reviews_this_month: number; period_start: Date }>(
    `SELECT ai_reviews_this_month, period_start FROM user_plan_usage WHERE user_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
}

/**
 * Atomically take one AI check from this month's allowance, or throw PlanLimitError.
 * Call `refundReview` if the check then fails.
 */
export async function reserveReview(pool: pg.Pool, userId: number) {
  const { rows } = await pool.query(
    `INSERT INTO user_plan_usage (user_id, ai_reviews_this_month, period_start)
     VALUES ($1, 1, date_trunc('month', CURRENT_DATE)::date)
     ON CONFLICT (user_id) DO UPDATE SET
       ai_reviews_this_month = CASE
         WHEN user_plan_usage.period_start < date_trunc('month', CURRENT_DATE)::date THEN 1
         ELSE user_plan_usage.ai_reviews_this_month + 1
       END,
       period_start = date_trunc('month', CURRENT_DATE)::date
       WHERE user_plan_usage.period_start < date_trunc('month', CURRENT_DATE)::date
         OR user_plan_usage.ai_reviews_this_month < $2::int
     RETURNING user_id`,
    [userId, LIMITS.maxAiReviewsPerMonth],
  );
  if (rows.length === 0) {
    throw new PlanLimitError(
      'review_limit',
      `You've used this month's ${LIMITS.maxAiReviewsPerMonth} AI checks. They reset on the 1st.`,
    );
  }
}

export async function refundReview(pool: pg.Pool, userId: number) {
  await pool.query(
    `UPDATE user_plan_usage SET ai_reviews_this_month = GREATEST(ai_reviews_this_month - 1, 0)
     WHERE user_id = $1 AND period_start = date_trunc('month', CURRENT_DATE)::date`,
    [userId],
  );
}

export function assertScreenCount(document: { project?: { frames?: unknown[] } }) {
  if (countScreensInDocument(document) > LIMITS.maxScreensPerProject) {
    throw new PlanLimitError('screen_limit', `A project can have up to ${LIMITS.maxScreensPerProject} pages on its journey.`);
  }
}

/** `counted`: the new project is already in the count, inside a transaction that undoes it. */
export async function assertCanCreateProject(pool: pg.Pool | pg.PoolClient, userId: number, counted = false) {
  if ((await countUserProjects(pool, userId)) >= LIMITS.maxProjects + (counted ? 1 : 0)) {
    throw new PlanLimitError('project_limit', `You can have up to ${LIMITS.maxProjects} projects. Delete one to make room.`);
  }
}

function reviewsUsedThisMonth(usage: { ai_reviews_this_month: number; period_start: Date } | null): number {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  return usage && new Date(usage.period_start) >= monthStart ? usage.ai_reviews_this_month : 0;
}

/**
 * Crawling someone's site from our servers is costly and easy to misuse, and nothing in the app
 * offers it any more, so it stays with the accounts that already had it.
 */
export async function assertCanCrawl(pool: pg.Pool, userId: number) {
  const { rows } = await pool.query<{ plan_tier: string }>(`SELECT plan_tier FROM users WHERE id = $1`, [userId]);
  if (rows[0]?.plan_tier !== 'pro') {
    throw new PlanLimitError('crawl_unavailable', "Importing a website by crawling it isn't available for this account.");
  }
}

export type GenerationKind = 'flow' | 'screen_design';

const GENERATION_LIMIT: Record<GenerationKind, { key: keyof typeof LIMITS; code: string; noun: string }> = {
  flow: { key: 'maxFlowGenerationsPerMonth', code: 'flow_generation_limit', noun: 'flow generation' },
  screen_design: { key: 'maxScreenDesignsPerMonth', code: 'screen_design_limit', noun: 'screen design' },
};

export async function getGenerationUsage(pool: pg.Pool, userId: number): Promise<Record<GenerationKind, number>> {
  const { rows } = await pool.query<{ kind: GenerationKind; count: number }>(
    `SELECT kind, count FROM ai_generation_usage
     WHERE user_id = $1 AND period_start = date_trunc('month', CURRENT_DATE)::date`,
    [userId],
  );
  const usage: Record<GenerationKind, number> = { flow: 0, screen_design: 0 };
  for (const row of rows) usage[row.kind] = row.count;
  return usage;
}

/**
 * Atomically take one generation from this month's allowance, or throw PlanLimitError.
 * Call `refundGeneration` if the generation then fails, so failures don't count.
 */
export async function reserveGeneration(pool: pg.Pool, userId: number, kind: GenerationKind) {
  const meta = GENERATION_LIMIT[kind];
  const limit = LIMITS[meta.key];
  const { rows } = await pool.query<{ count: number }>(
    `INSERT INTO ai_generation_usage (user_id, kind, period_start, count)
     SELECT $1, $2, date_trunc('month', CURRENT_DATE)::date, 1 WHERE $3::int > 0
     ON CONFLICT (user_id, kind, period_start) DO UPDATE SET count = ai_generation_usage.count + 1
       WHERE ai_generation_usage.count < $3::int
     RETURNING count`,
    [userId, kind, limit],
  );
  if (rows.length === 0) {
    throw new PlanLimitError(meta.code, `You've used this month's ${limit} ${meta.noun}s. They reset on the 1st.`);
  }
}

export async function refundGeneration(pool: pg.Pool, userId: number, kind: GenerationKind) {
  await pool.query(
    `UPDATE ai_generation_usage SET count = GREATEST(count - 1, 0)
     WHERE user_id = $1 AND kind = $2 AND period_start = date_trunc('month', CURRENT_DATE)::date`,
    [userId, kind],
  );
}

export class PlanLimitError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = 'PlanLimitError';
  }
}

export async function getPlanSummary(pool: pg.Pool, userId: number) {
  const projects = await countUserProjects(pool, userId);
  const reviewsUsed = reviewsUsedThisMonth(await getReviewUsage(pool, userId));
  const generations = await getGenerationUsage(pool, userId);
  return {
    tier: 'free' as const,
    limits: LIMITS,
    usage: {
      projects,
      aiReviewsThisMonth: reviewsUsed,
      flowGenerationsThisMonth: generations.flow,
      screenDesignsThisMonth: generations.screen_design,
    },
  };
}

export function normalizeOwnerId(id: number | string) {
  return normalizeUserId(id);
}
