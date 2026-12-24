import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useDesigner } from '../designer/store';
import { CHECK_SAVED_EVENT } from '../designer/projectApi';
import { DEMO_REVIEW_ISSUES, demoReviewProjectId } from '../designer/demoReviewProject';
import { friendlyError, isAiUnavailable } from './apiError';
import { getReviewRun, listReviewRuns, patchReviewIssue, startReview, type ReviewIssue } from './reviewApi';

export type Severity = 'critical' | 'major' | 'minor' | 'info';

export const SEVERITY_ORDER: Severity[] = ['critical', 'major', 'minor', 'info'];

export function severityOf(issue: { severity: string }): Severity {
	return (SEVERITY_ORDER as string[]).includes(issue.severity) ? (issue.severity as Severity) : 'info';
}

export type ReviewState = {
	issues: ReviewIssue[];
	status: 'idle' | 'running' | 'ready' | 'failed';
	aiUnavailable: boolean;
	notice: string | null;
	activeIssueId: string | null;
	demo: boolean;
	setActiveIssue: (id: string | null) => void;
	runReview: () => Promise<void>;
	/** A check has finished, even if it found nothing. */
	checked: boolean;
	resolve: (issue: ReviewIssue) => void;
};

const ReviewContext = createContext<ReviewState | null>(null);

/** Optional: the share page and plain canvases have no review. */
export function useReview() {
	return useContext(ReviewContext);
}

/** Demo issues reference screens by position in the Hookoh demo journey. */
const DEMO_FRAME_INDEX: Record<string, number> = { iss_ux_1: 0, iss_drop_1: 1, iss_missing_1: 2 };

export function ReviewProvider({
	projectId,
	demo = false,
	demoIssues,
	children,
}: {
	projectId?: string;
	demo?: boolean;
	/** Sample findings for an example; without them the sign-in example's are used. */
	demoIssues?: ReviewIssue[];
	children: ReactNode;
}) {
	const { state } = useDesigner();
	const frames = state.project.frames;
	const [issues, setIssues] = useState<ReviewIssue[]>(demoIssues ?? []);
	const [runId, setRunId] = useState<string | null>(null);
	const [status, setStatus] = useState<ReviewState['status']>(demoIssues ? 'ready' : 'idle');
	const [aiUnavailable, setAiUnavailable] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);
	const [activeIssueId, setActiveIssue] = useState<string | null>(null);
	const pollRef = useRef<number | null>(null);

	// Demo: attach the fixed sample issues to the demo screens once they load.
	useEffect(() => {
		if (!demo || state.project.id !== demoReviewProjectId || issues.length > 0) return;
		const flowFrames = frames.filter((f) => !f.ghost);
		setIssues(
			DEMO_REVIEW_ISSUES.map((i) => ({
				...i,
				frameId: flowFrames[DEMO_FRAME_INDEX[i.id] ?? 0]?.id,
				annotationId: undefined,
			})),
		);
		setStatus('ready');
	}, [demo, frames, issues.length, state.project.id]);

	// Real project: show the latest completed review on open.
	useEffect(() => {
		if (demo || !projectId) return;
		let cancelled = false;
		const load = () =>
			listReviewRuns(projectId)
				.then(async ({ runs }) => {
					const latest = runs.find((r) => r.status === 'completed');
					if (!latest || cancelled) return;
					const run = await getReviewRun(projectId, latest.id);
					if (cancelled) return;
					setRunId(latest.id);
					setIssues(run.issues ?? []);
					setStatus('ready');
				})
				.catch(() => undefined);
		void load();
		// Their own AI just saved a check over MCP.
		const onSaved = (e: Event) => {
			if ((e as CustomEvent<string>).detail === projectId) void load();
		};
		window.addEventListener(CHECK_SAVED_EVENT, onSaved);
		return () => {
			cancelled = true;
			window.removeEventListener(CHECK_SAVED_EVENT, onSaved);
		};
	}, [demo, projectId]);

	useEffect(
		() => () => {
			if (pollRef.current) window.clearInterval(pollRef.current);
		},
		[],
	);

	const runReview = useCallback(async () => {
		if (demo || !projectId) return;
		setNotice(null);
		setStatus('running');
		try {
			const res = await startReview(projectId);
			setRunId(res.runId);
			if (pollRef.current) window.clearInterval(pollRef.current);
			pollRef.current = window.setInterval(() => {
				void getReviewRun(projectId, res.runId)
					.then((run) => {
						if (run.status !== 'completed' && run.status !== 'failed') return;
						if (pollRef.current) window.clearInterval(pollRef.current);
						setIssues(run.issues ?? []);
						setStatus(run.status === 'completed' ? 'ready' : 'failed');
						if (run.status === 'failed') setNotice('That check didn’t finish. Please run it again.');
					})
					.catch(() => undefined);
			}, 900);
		} catch (e) {
			if (isAiUnavailable(e)) setAiUnavailable(true);
			else setNotice(friendlyError(e, 'We couldn’t start the check. Please try again.'));
			setStatus(issues.length ? 'ready' : 'idle');
		}
	}, [demo, projectId, issues.length]);

	const setIssueStatus = useCallback(
		(issue: ReviewIssue, next: 'resolved') => {
			setIssues((prev) => prev.map((i) => (i.id === issue.id ? { ...i, status: next } : i)));
			if (!demo && projectId && runId) {
				void patchReviewIssue(projectId, runId, issue.id, next).catch(() =>
					setNotice('Saved on this device; we’ll sync the change when you’re back online.'),
				);
			}
		},
		[demo, projectId, runId],
	);

	const resolve = useCallback((issue: ReviewIssue) => setIssueStatus(issue, 'resolved'), [setIssueStatus]);

	const value = useMemo<ReviewState>(
		() => ({
			issues,
			status,
			aiUnavailable,
			notice,
			activeIssueId,
			demo,
			setActiveIssue,
			runReview,
			checked: status === 'ready',
			resolve,
		}),
		[issues, status, aiUnavailable, notice, activeIssueId, demo, runReview, resolve],
	);

	return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}
