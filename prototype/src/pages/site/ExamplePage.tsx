import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { DesignerWorkspace } from '../../designer/DesignerWorkspace';
import { EXAMPLES, loadSharedExample } from '../../designer/demoProjects/examples';
import { AppReviewPanel } from '../app/AppReviewPanel';
import '../../app-ui.css';
import '../../marketing/marketing.css';

/** Shared layout for every example: heading, a way back to all examples, and the map in a stage. */
function ExampleShell({ kicker, title, lead, children }: { kicker: string; title: string; lead: string; children: ReactNode }) {
	return (
		<div className="bx-page demo-flow-example">
			<header className="bx-page-head demo-head">
				<div>
					<span className="bx-kicker">{kicker}</span>
					<h1>{title}</h1>
					<p className="bx-lead">{lead}</p>
				</div>
				<div className="demo-head__actions">
					<Link to="/examples" className="btn btn-ghost">
						All examples
					</Link>
					<Link to="/app" className="btn btn-primary">
						Design your own
					</Link>
				</div>
			</header>
			<div className="demo-flow-example__stage" data-testid="example-stage">
				{children}
			</div>
		</div>
	);
}

/** One example: look around, click through it, read the check. */
export function ExamplePage(props: { slug?: string }) {
	const params = useParams();
	const slug = props.slug ?? params.slug;
	const info = EXAMPLES.find((e) => e.slug === slug);
	if (!info) return <Navigate to="/examples" replace />;
	const { document, findings } = info.load();
	return (
		<ExampleShell key={slug} kicker="Example" title={info.title} lead={`${info.body} The notes show where people would struggle. Press Prototype to click through.`}>
			<DesignerWorkspace readOnly compactChrome embedded initialDocument={document} review={{ demo: true, demoIssues: findings }} aside={<AppReviewPanel />} />
		</ExampleShell>
	);
}

export function SharedExamplePage() {
	return (
		<ExampleShell kicker="Example share link" title="Shared prototype link" lead="What people see when you send them a link: the journey to look at, and the prototype to click through.">
			<div className="app-share-layout">
				<DesignerWorkspace readOnly compactChrome embedded initialDocument={loadSharedExample().document} />
				<footer className="app-share-footer">
					Made with <a href="#/">Bareframe</a>
				</footer>
			</div>
		</ExampleShell>
	);
}
