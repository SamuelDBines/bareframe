import type pg from 'pg';
import type { ProjectDocument } from '@bareframe/designer-core';
import { getProjectById } from '../db/projects.js';
import { refundReview } from '../plans/limits.js';

export type ReviewIssueCategory =
  | 'ux_problem'
  | 'missing_state'
  | 'drop_off_estimate'
  | 'accessibility'
  | 'design_consistency'
  | 'alternative_solution';

export type ReviewIssue = {
  id: string;
  category: ReviewIssueCategory;
  severity: 'critical' | 'major' | 'minor' | 'info';
  title: string;
  explanation: string;
  fix: string;
  pageId?: string;
  frameId?: string;
  stepRef?: string;
  annotationId?: string;
  previewHint?: string;
  status: 'open' | 'resolved' | 'dismissed';
};

export type ReviewLlmAdapter = {
  completeJson<T>(input: { projectName: string; frameCount: number; pageCount: number }): Promise<T>;
};

export type ReviewDiff = {
  added: { title: string; category: string }[];
  removed: { title: string; category: string }[];
  unchanged: number;
};

export function computeReviewDiff(
  previous: ReviewIssue[] | null | undefined,
  current: ReviewIssue[],
): ReviewDiff | null {
  if (!previous?.length) return null;
  const key = (i: Pick<ReviewIssue, 'title' | 'category'>) => `${i.category}::${i.title.trim().toLowerCase()}`;
  const prevOpen = previous.filter((i) => i.status === 'open');
  const prevKeys = new Set(prevOpen.map(key));
  const curKeys = new Set(current.filter((i) => i.status === 'open').map(key));
  const added = current
    .filter((i) => i.status === 'open' && !prevKeys.has(key(i)))
    .map((i) => ({ title: i.title, category: i.category }));
  const removed = prevOpen
    .filter((i) => !curKeys.has(key(i)))
    .map((i) => ({ title: i.title, category: i.category }));
  const unchanged = current.filter((i) => i.status === 'open' && prevKeys.has(key(i))).length;
  return { added, removed, unchanged };
}

export function createFixtureReviewLlm(project: ProjectDocument): ReviewLlmAdapter {
  return {
    async completeJson<T>() {
      const frames = project.project.frames;
      const firstFrame = frames[0];
      const issues: ReviewIssue[] = [
        {
          id: 'iss_ux_1',
          category: 'ux_problem',
          severity: 'major',
          title: 'Primary action competes with secondary nav',
          explanation:
            'Sign-in and the main CTA share visual weight on the landing screen, which can slow first-time comprehension.',
          fix: 'Demote secondary actions to ghost buttons and keep one primary CTA per viewport.',
          frameId: firstFrame?.id,
          status: 'open',
        },
        {
          id: 'iss_missing_1',
          category: 'missing_state',
          severity: 'major',
          title: 'No empty or error state on the queue screen',
          explanation: 'Users who have no scheduled posts will hit a dead end without guidance.',
          fix: 'Add an empty-state component with a single “Create first post” action.',
          status: 'open',
        },
        {
          id: 'iss_drop_1',
          category: 'drop_off_estimate',
          severity: 'info',
          title: 'Likely drop-off after sign-in code (estimate)',
          explanation:
            'Magic-link flows often lose users between email entry and code confirmation when there is no progress indicator.',
          fix: 'Add a 3-step progress header and resend-code affordance.',
          status: 'open',
        },
        {
          id: 'iss_a11y_1',
          category: 'accessibility',
          severity: 'minor',
          title: 'Focus order may skip hero inputs',
          explanation: 'WCAG 2.2 focus order should follow visual reading order on mobile.',
          fix: 'Ensure tab order: logo → primary field → primary button → secondary links.',
          status: 'open',
        },
        {
          id: 'iss_design_1',
          category: 'design_consistency',
          severity: 'minor',
          title: 'Mixed button styles detected',
          explanation: 'Some controls use browser-default styling instead of @bareframe/react tokens.',
          fix: 'Standardise on bf-btn primary/secondary variants from the active theme.',
          status: 'open',
        },
        {
          id: 'iss_alt_1',
          category: 'alternative_solution',
          severity: 'info',
          title: 'Consider OTP input component for codes',
          explanation: 'A segmented OTP field reduces errors versus a plain text input.',
          fix: 'Replace code field with @bareframe/react otp-input and scaffolded screen preview.',
          previewHint: 'otp-input',
          status: 'open',
        },
      ];
      return { issues } as T;
    },
  };
}

function newIssueId() {
  return `iss_${Math.random().toString(36).slice(2, 10)}`;
}

export async function processReviewRun(
  pool: pg.Pool,
  runId: string,
  userId: number,
  llm: ReviewLlmAdapter,
): Promise<void> {
  const { rows } = await pool.query<{
    project_id: string;
    previous_run_id: string | null;
  }>(`SELECT project_id, previous_run_id FROM review_runs WHERE id = $1 AND owner_user_id = $2`, [
    runId,
    userId,
  ]);
  const row = rows[0];
  if (!row) throw new Error('Review run not found');

  await pool.query(`UPDATE review_runs SET status = 'running' WHERE id = $1`, [runId]);

  try {
    const project = await getProjectById(pool, row.project_id);
    if (!project) throw new Error('Project not found');

    const doc = project.document as ProjectDocument;
    let previousIssues: ReviewIssue[] | null = null;
    if (row.previous_run_id) {
      const prevRun = await getReviewRun(pool, row.previous_run_id, userId);
      previousIssues = (prevRun?.issues as ReviewIssue[] | undefined) ?? null;
    }

    const out = await llm.completeJson<{ issues: ReviewIssue[] }>({
      projectName: project.name,
      frameCount: doc.project.frames.length,
      pageCount: doc.project.pages.length,
    });

    // Findings live on the run, not in the document: writing there would clash with unsaved edits.
    const issues = out.issues.map(
      (issue): ReviewIssue => ({ ...issue, id: issue.id || newIssueId(), status: issue.status ?? 'open' }),
    );

    const diff = computeReviewDiff(previousIssues, issues);

    const summary = {
      open: issues.filter((i) => i.status === 'open').length,
      resolved: issues.filter((i) => i.status === 'resolved').length,
      dismissed: issues.filter((i) => i.status === 'dismissed').length,
      changedFromPrevious: Boolean(row.previous_run_id),
      diff,
    };

    await pool.query(
      `UPDATE review_runs SET status = 'completed', issues = $2, summary = $3, completed_at = NOW() WHERE id = $1`,
      [runId, JSON.stringify(issues), JSON.stringify(summary)],
    );
  } catch (err) {
    // The cause goes to the server log; people see a plain message.
    const message = 'The check could not finish.';
    await refundReview(pool, userId);
    await pool.query(`UPDATE review_runs SET status = 'failed', error_message = $2 WHERE id = $1`, [
      runId,
      message,
    ]);
    throw err;
  }
}

export async function createReviewRun(pool: pg.Pool, projectId: string, userId: number) {
  const { rows: prev } = await pool.query<{ id: string }>(
    `SELECT id FROM review_runs WHERE project_id = $1 AND status = 'completed' ORDER BY created_at DESC LIMIT 1`,
    [projectId],
  );
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO review_runs (project_id, owner_user_id, previous_run_id)
     VALUES ($1, $2, $3) RETURNING id`,
    [projectId, userId, prev[0]?.id ?? null],
  );
  return rows[0]!.id;
}

/** Records a finished check, as if we had run it. */
export async function saveFindings(
  pool: pg.Pool,
  projectId: string,
  userId: number,
  findings: Omit<ReviewIssue, 'id' | 'status'>[],
) {
  const issues = findings.map((f): ReviewIssue => ({ ...f, id: newIssueId(), status: 'open' }));
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO review_runs (project_id, owner_user_id, status, issues, summary, completed_at)
     VALUES ($1, $2, 'completed', $3, $4, NOW()) RETURNING id`,
    [projectId, userId, JSON.stringify(issues), JSON.stringify({ open: issues.length, resolved: 0, dismissed: 0 })],
  );
  return rows[0]!.id;
}

export async function getReviewRun(pool: pg.Pool, runId: string, userId: number) {
  const { rows } = await pool.query(
    `SELECT * FROM review_runs WHERE id = $1 AND owner_user_id = $2`,
    [runId, userId],
  );
  return rows[0] ?? null;
}

export async function listReviewRuns(pool: pg.Pool, projectId: string, userId: number) {
  const { rows } = await pool.query(
    `SELECT id, status, summary, created_at, completed_at FROM review_runs
     WHERE project_id = $1 AND owner_user_id = $2 ORDER BY created_at DESC LIMIT 20`,
    [projectId, userId],
  );
  return rows;
}

export async function patchReviewIssue(
  pool: pg.Pool,
  runId: string,
  issueId: string,
  userId: number,
  status: 'open' | 'resolved' | 'dismissed',
) {
  const run = await getReviewRun(pool, runId, userId);
  if (!run) return null;
  const issues = run.issues as ReviewIssue[];
  const idx = issues.findIndex((i) => i.id === issueId);
  if (idx < 0) return null;
  issues[idx] = { ...issues[idx], status };
  await pool.query(`UPDATE review_runs SET issues = $2 WHERE id = $1`, [runId, JSON.stringify(issues)]);
  return issues[idx];
}
