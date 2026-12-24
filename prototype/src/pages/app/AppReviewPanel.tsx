import { Link } from 'react-router-dom';
import { SEVERITY_ORDER, severityOf, useReview } from '../../app/ReviewContext';
import { useAiAvailable } from '../../app/useAiAvailable';
import { useDesigner } from '../../designer/store';

type Props = { onClose?: () => void; onOpenPage?: (pageId: string) => void };

/** One plain list: which pages are confusing, why, and what to try. */
export function AppReviewPanel({ onClose, onOpenPage }: Props) {
	const review = useReview();
	const { state, dispatch } = useDesigner();
	const aiAvailable = useAiAvailable();
	if (!review) return null;

	const { project } = state;
	const issues = review.issues
		.filter((i) => i.status !== 'dismissed')
		.sort(
			(a, b) =>
				Number(a.status !== 'open') - Number(b.status !== 'open') ||
				SEVERITY_ORDER.indexOf(severityOf(a)) - SEVERITY_ORDER.indexOf(severityOf(b)),
		);
	const running = review.status === 'running';
	const pageFor = (issue: (typeof issues)[number]) => {
		const frame = project.frames.find((f) => f.id === issue.frameId);
		return project.pages.find((p) => p.id === (issue.pageId ?? frame?.pageId));
	};

	return (
		<aside className="check-panel" aria-label="AI check" data-testid="check-panel">
			<div className="check-panel__head">
				<h2>AI check</h2>
				{onClose ? (
					<button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
						Close
					</button>
				) : null}
			</div>
			<p className="inspector__hint">Where people might get stuck or give up. It’s a rough guide.</p>
			{review.demo ? null : (
				<p className="inspector__hint">
					{aiAvailable ? 'You can also use your own AI: ' : 'Your own AI does the checking: '}
					<Link to="/app/settings">connect it</Link>, then ask it to check “{project.name}”.
				</p>
			)}
			{review.demo || !aiAvailable ? null : (
				<button
					type="button"
					className="btn btn-primary btn-sm"
					data-testid="run-review"
					disabled={running || review.aiUnavailable || project.pages.length === 0}
					onClick={() => void review.runReview()}
				>
					{running ? 'Checking…' : issues.length ? 'Check again' : 'Check my pages'}
				</button>
			)}
			<div role="status">
				{review.aiUnavailable ? <p className="check-panel__note">The AI check isn’t available right now. Try again later.</p> : null}
				{review.notice ? <p className="check-panel__note">{review.notice}</p> : null}
				{running ? <p className="check-panel__note">Reading your pages…</p> : null}
				{!running && review.checked && issues.length === 0 ? (
					<p className="check-panel__note">Nothing confusing stood out.</p>
				) : null}
			</div>
			<ul className="check-list">
				{issues.map((issue) => {
					const page = pageFor(issue);
					const frame = project.frames.find((f) => f.id === issue.frameId) ?? project.frames.find((f) => f.pageId === page?.id);
					return (
						<li
							key={issue.id}
							className={`check-item${issue.status === 'open' ? '' : ' is-done'}${review.activeIssueId === issue.id ? ' is-active' : ''}`}
							data-testid="review-finding"
						>
							{page ? (
								<button
									type="button"
									className="btn-link"
									onClick={() => {
										review.setActiveIssue(issue.id);
										if (frame) dispatch({ type: 'selectFrame', frameId: frame.id });
										onOpenPage?.(page.id);
									}}
								>
									{page.name}
								</button>
							) : null}
							{issue.category === 'drop_off_estimate' ? <span className="check-item__leave">People may leave here</span> : null}
							<h3>{issue.title}</h3>
							<p>{issue.explanation}</p>
							{issue.fix ? (
								<p>
									<strong>Try:</strong> {issue.fix}
								</p>
							) : null}
							{issue.status === 'open' ? (
								<button type="button" className="btn btn-secondary btn-sm" onClick={() => review.resolve(issue)}>
									Mark as done
								</button>
							) : (
								<span className="check-item__done">Done</span>
							)}
						</li>
					);
				})}
			</ul>
		</aside>
	);
}
