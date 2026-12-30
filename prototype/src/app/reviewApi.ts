import { apiFail } from './apiError';

export type ReviewIssue = {
  id: string;
  category: string;
  severity: 'critical' | 'major' | 'minor' | 'info' | string;
  title: string;
  explanation: string;
  fix: string;
  status: 'open' | 'resolved' | 'dismissed' | string;
  frameId?: string;
  pageId?: string;
  annotationId?: string;
};

export async function createProjectShare(
  projectId: string,
  opts?: { play?: boolean; startFrameId?: string },
) {
  const res = await fetch(`/api/projects/${projectId}/share`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(opts ?? {}),
  });
  if (!res.ok) await apiFail(res, 'Could not create share link');
  return res.json() as Promise<{ token: string; sharePath: string; publicUrl: string }>;
}

export async function startReview(projectId: string) {
  const res = await fetch(`/api/projects/${projectId}/reviews`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) await apiFail(res, 'Review failed to start');
  return res.json() as Promise<{ runId: string; status: string }>;
}

export async function getReviewRun(projectId: string, runId: string) {
  const res = await fetch(`/api/projects/${projectId}/reviews/${runId}`, { credentials: 'include' });
  if (!res.ok) await apiFail(res, 'Review not found');
  return res.json() as Promise<{
    status: string;
    issues?: ReviewIssue[];
    summary?: { changedFromPrevious?: boolean; diff?: unknown } | null;
  }>;
}

export async function patchReviewIssue(
  projectId: string,
  runId: string,
  issueId: string,
  status: 'open' | 'resolved' | 'dismissed',
) {
  const res = await fetch(`/api/projects/${projectId}/reviews/${runId}/issues/${issueId}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) await apiFail(res, 'Update failed');
  return res.json();
}

export async function fetchPublicShare(token: string) {
  const res = await fetch(`/api/share/${token}`);
  if (!res.ok) await apiFail(res, 'Share link not found');
  const type = res.headers.get('content-type') ?? '';
  // Static hosting without the API answers with index.html; treat that as "not found".
  if (!type.includes('json')) await apiFail(new Response(null, { status: 404 }), 'Share link not found');
  return res.json();
}

export async function listReviewRuns(projectId: string) {
  const res = await fetch(`/api/projects/${projectId}/reviews`, { credentials: 'include' });
  if (!res.ok) await apiFail(res, 'Failed to list reviews');
  return res.json() as Promise<{ runs: { id: string; status: string }[] }>;
}
