import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { SignInButton } from '../../components/SignInButton';
import { DesignerWorkspace } from '../../designer/DesignerWorkspace';
import { useHasDraft } from '../../designer/drafts';

export function AppProjectPage() {
	const { projectId } = useParams<{ projectId: string }>();
	const { status } = useAuth();
	const draft = useHasDraft(projectId);

	// Signing in may be moving this project to the account, so wait to see where it is.
	if (status === 'loading') {
		return (
			<div className="share-loading" role="status" data-testid="project-opening">
				Opening project…
			</div>
		);
	}

	if (!draft && status !== 'authenticated') {
		return (
			<div className="bx-page app-home">
				<section className="app-empty" data-testid="project-needs-sign-in">
					<h1>{status === 'unavailable' ? 'We can’t open this project right now' : 'Sign in to open this project'}</h1>
					<p>
						{status === 'unavailable'
							? 'Please try again in a few minutes.'
							: 'It isn’t saved in this browser. If it’s in your account, sign in to carry on.'}
					</p>
					<div className="app-empty__actions">
						{status === 'unavailable' ? null : <SignInButton next={`/app/project/${projectId}`} className="btn btn-primary btn-lg" />}
						<Link to="/app" className="btn btn-secondary btn-lg">
							Your projects
						</Link>
					</div>
				</section>
			</div>
		);
	}

	return (
		<DesignerWorkspace
			key={`${projectId}${draft ? ':draft' : ''}`}
			projectId={projectId}
			compactChrome
			appChrome={{ projectId, showShare: Boolean(projectId) && !draft, draft }}
			review={{ projectId: draft ? undefined : projectId }}
		/>
	);
}

/** Old project sub-pages (website import, extension) lead back to the project. */
export function ProjectRedirect() {
	const { projectId } = useParams<{ projectId: string }>();
	return <Navigate to={`/app/project/${projectId}`} replace />;
}
