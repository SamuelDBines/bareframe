import { Hono } from 'hono';
import type pg from 'pg';
import { z } from 'zod';
import type { Config } from '../config.js';
import { createProjectAuthMiddleware, getActor, handleProjectError } from '../projects/auth.js';
import { findPage } from '@bareframe/designer-core';
import { assertProjectAccess, ProjectAccessError } from '../db/projects.js';
import { getPlanSummary, PlanLimitError, reserveReview } from '../plans/limits.js';
import Anthropic from '@anthropic-ai/sdk';
import { createClaudeReviewLlm } from './claude.js';
import { createOpenAiCompatibleReviewLlm } from './llm.js';
import {
  createFixtureReviewLlm,
  createReviewRun,
  saveFindings,
  getReviewRun,
  listReviewRuns,
  patchReviewIssue,
  processReviewRun,
} from './process-review.js';
import { publishCheckSaved } from '../projects/events.js';
import { createDeterministicReviewLlm } from './deterministic.js';

const savedCheckSchema = z.object({
  findings: z
    .array(
      z.object({
        page: z.string().optional(),
        title: z.string().trim().min(1).max(160),
        why: z.string().trim().min(1).max(1000),
        fix: z.string().trim().max(1000).default(''),
        peopleLeave: z.boolean().default(false),
      }),
    )
    .max(20),
});

function reviewLlmForProject(
  config: Config,
  claude: Anthropic | null,
  projectDoc: import('@bareframe/designer-core').ProjectDocument,
) {
  if (claude) return createClaudeReviewLlm(claude, projectDoc);
  if (config.llmAdapter === 'openai_compatible' && config.llmApiKey && config.llmBaseUrl && config.llmModel) {
    return createOpenAiCompatibleReviewLlm(config, projectDoc);
  }
  if (config.llmAdapter === 'fixture' || config.nodeEnv === 'test') {
    return createFixtureReviewLlm(projectDoc);
  }
  return createDeterministicReviewLlm(projectDoc);
}

export function createReviewsRouter(pool: pg.Pool, config: Config) {
  const auth = createProjectAuthMiddleware(pool, config);
  const claude = config.anthropicApiKey ? new Anthropic({ apiKey: config.anthropicApiKey, timeout: 60_000 }) : null;
  const router = new Hono();
  router.use('*', auth);

  router.get('/plan', async (c) => {
    const actor = getActor(c);
    if (actor.kind === 'token') return c.json({ error: 'Forbidden' }, 403);
    return c.json(await getPlanSummary(pool, actor.userId));
  });

  router.get('/projects/:projectId/reviews', async (c) => {
    try {
      const actor = getActor(c);
      if (actor.kind === 'token') return c.json({ error: 'Forbidden' }, 403);
      const projectId = c.req.param('projectId');
      await assertProjectAccess(pool, projectId, actor, 'projects:read');
      const runs = await listReviewRuns(pool, projectId, actor.userId);
      return c.json({ runs });
    } catch (err) {
      return handleProjectError(c, err);
    }
  });

  router.post('/projects/:projectId/reviews', async (c) => {
    try {
      const actor = getActor(c);
      const projectId = c.req.param('projectId');
      const project = await assertProjectAccess(
        pool,
        projectId,
        actor,
        actor.kind === 'token' ? 'reviews:write' : undefined,
      );
      await reserveReview(pool, actor.userId);
      const runId = await createReviewRun(pool, projectId, actor.userId);
      const llm = reviewLlmForProject(config, claude, project.document);
      if (process.env.REVIEW_INLINE === '1' || config.nodeEnv === 'test') {
        await processReviewRun(pool, runId, actor.userId, llm);
      } else {
        setImmediate(() => {
          // Already recorded on the run; without this catch a failed check would stop the server.
          processReviewRun(pool, runId, actor.userId, llm).catch((err) => console.error('AI check failed', err));
        });
      }
      const run = await getReviewRun(pool, runId, actor.userId);
      return c.json({ runId, status: run?.status ?? 'queued' }, 202);
    } catch (err) {
      if (err instanceof PlanLimitError) {
        return c.json({ error: err.code, message: err.message }, 429);
      }
      return handleProjectError(c, err);
    }
  });

  // A check done by someone's own AI over MCP: it costs us nothing, so it doesn't use up their monthly checks.
  router.post('/projects/:projectId/findings', async (c) => {
    try {
      const actor = getActor(c);
      const projectId = c.req.param('projectId');
      const project = await assertProjectAccess(pool, projectId, actor, 'reviews:write');
      const body = savedCheckSchema.safeParse(await c.req.json().catch(() => null));
      if (!body.success) {
        const message = body.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
        return c.json({ error: 'Invalid findings', message }, 400);
      }
      const { pages, frames } = project.document.project;
      const unknown = body.data.findings.filter((f) => f.page && !findPage(pages, f.page)).map((f) => f.page);
      if (unknown.length) {
        return c.json({ error: 'Unknown page', message: `No page called ${unknown.join(', ')}. Pages: ${pages.map((p) => p.name).join(', ')}` }, 400);
      }
      const runId = await saveFindings(
        pool,
        projectId,
        actor.userId,
        body.data.findings.map((f) => {
          const page = f.page ? findPage(pages, f.page) : undefined;
          return {
            category: f.peopleLeave ? 'drop_off_estimate' : 'ux_problem',
            severity: f.peopleLeave ? 'major' : 'minor',
            title: f.title,
            explanation: f.why,
            fix: f.fix,
            pageId: page?.id,
            frameId: frames.find((frame) => frame.pageId === page?.id && !frame.ghost)?.id,
          };
        }),
      );
      publishCheckSaved(projectId);
      return c.json({ runId, saved: body.data.findings.length }, 201);
    } catch (err) {
      return handleProjectError(c, err);
    }
  });

  router.get('/projects/:projectId/reviews/:runId', async (c) => {
    try {
      const actor = getActor(c);
      const projectId = c.req.param('projectId');
      await assertProjectAccess(
        pool,
        projectId,
        actor,
        actor.kind === 'token' ? 'reviews:write' : undefined,
      );
      const run = await getReviewRun(pool, c.req.param('runId'), actor.userId);
      if (!run) return c.json({ error: 'Not found' }, 404);
      return c.json({
        id: run.id,
        status: run.status,
        issues: run.issues,
        summary: run.summary,
        error: run.error_message,
        createdAt: run.created_at,
        completedAt: run.completed_at,
      });
    } catch (err) {
      return handleProjectError(c, err);
    }
  });

  router.patch('/projects/:projectId/reviews/:runId/issues/:issueId', async (c) => {
    try {
      const actor = getActor(c);
      if (actor.kind === 'token') return c.json({ error: 'Forbidden' }, 403);
      const body = await c.req.json<{ status: 'open' | 'resolved' | 'dismissed' }>();
      const issue = await patchReviewIssue(
        pool,
        c.req.param('runId'),
        c.req.param('issueId'),
        actor.userId,
        body.status,
      );
      if (!issue) return c.json({ error: 'Not found' }, 404);
      return c.json({ issue });
    } catch (err) {
      return handleProjectError(c, err);
    }
  });

  return router;
}

export function createPublicShareRouter(pool: pg.Pool) {
  const router = new Hono();
  router.get('/share/:token', async (c) => {
    const token = c.req.param('token');
    const { hashToken } = await import('../auth/crypto.js');
    const { rows } = await pool.query(
      `SELECT p.id, p.name, p.version, p.document, p.updated_at FROM projects p
       INNER JOIN users u ON u.id = p.owner_user_id
       WHERE (p.share_token_hash = $1 OR p.share_token_hash = $2) AND u.suspended_at IS NULL`,
      [token, hashToken(token)],
    );
    const project = rows[0];
    if (!project) return c.json({ error: 'Not found' }, 404);
    return c.json({
      id: project.id,
      name: project.name,
      version: project.version,
      document: project.document,
      updatedAt: project.updated_at,
      readOnly: true,
    });
  });
  return router;
}
