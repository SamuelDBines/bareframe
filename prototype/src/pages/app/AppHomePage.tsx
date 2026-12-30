import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { friendlyError } from '../../app/apiError';
import { githubSignInUrl, useAuth } from '../../auth/AuthContext';
import { deleteProject, listProjects, renameProject, type ApiProjectSummary } from '../../designer/projectApi';
import { ProjectCardMenu } from './ProjectCardMenu';
import { githubAuthReturnTo } from '../../sites/urls';
import { NewProjectDialog } from './NewProjectDialog';

function EmptyMapArt() {
	return (
		<div className="empty-art" aria-hidden>
			<i className="empty-art__card" />
			<span className="empty-art__line" />
			<i className="empty-art__card empty-art__card--accent">
				<b>+</b>
			</i>
			<span className="empty-art__line" />
			<i className="empty-art__card empty-art__card--ghost" />
		</div>
	);
}

function formatUpdated(iso?: string) {
	if (!iso) return null;
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return null;
	return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function AppHomePage() {
	const { status } = useAuth();
	const [projects, setProjects] = useState<ApiProjectSummary[] | null>(null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [dialog, setDialog] = useState(false);

	useEffect(() => {
		if (status !== 'authenticated') return;
		listProjects()
			.then((rows) => setProjects(rows))
			.catch((e) => {
				setProjects([]);
				setLoadError(friendlyError(e, 'We couldn’t load your projects.'));
			});
	}, [status]);

	if (status === 'loading') {
		return (
			<div className="bx-page app-home" aria-busy="true">
				<div className="app-home__skeleton" />
			</div>
		);
	}

	if (status !== 'authenticated') {
		return (
			<div className="bx-page app-home">
				<section className="app-empty" data-testid="app-signed-out">
					<EmptyMapArt />
					<h1>Sign in to start designing</h1>
					<p>
						It’s free. Your projects are saved to your account, or you can look around the example first.
					</p>
					<div className="app-empty__actions">
						{status === 'unavailable' ? (
							<button type="button" className="btn btn-primary btn-lg" disabled aria-describedby="signin-paused">
								Sign in with GitHub
							</button>
						) : (
							<a className="btn btn-primary btn-lg" href={githubSignInUrl(githubAuthReturnTo('/app'))}>
								Sign in with GitHub
							</a>
						)}
						<Link to="/demo/journey-review" className="btn btn-secondary btn-lg">
							Explore the example
						</Link>
					</div>
					{status === 'unavailable' ? (
						<p id="signin-paused" className="bx-hint app-empty__hint">
							Sign-in is unavailable right now. Please try again in a few minutes.
						</p>
					) : null}
				</section>
			</div>
		);
	}

	const list = projects ?? [];

	return (
		<div className="bx-page app-home">
			<header className="app-home__head">
				<div>
					<h1>Projects</h1>
					<p>Design pages, link them into a journey, share the prototype.</p>
				</div>
				<div className="app-home__actions">
					<button type="button" className="btn btn-primary" onClick={() => setDialog(true)} data-testid="new-project">
						New project
					</button>
				</div>
			</header>

			{loadError ? (
				<div className="bx-notice bx-notice--warn" role="alert" style={{ marginBottom: '1.5rem' }}>
					<span className="bx-notice__icon" aria-hidden>
						!
					</span>
					<p>{loadError}</p>
				</div>
			) : null}

			{projects === null ? (
				<div className="project-grid" aria-busy="true">
					<div className="project-card project-card--skeleton" />
					<div className="project-card project-card--skeleton" />
					<div className="project-card project-card--skeleton" />
				</div>
			) : list.length === 0 ? (
				<section className="app-empty app-empty--inline">
					<EmptyMapArt />
					<h2>Create your first project</h2>
					<p>Design a few pages, then link them into a journey.</p>
					<div className="app-empty__actions">
						<button type="button" className="btn btn-primary btn-lg" onClick={() => setDialog(true)}>
							New project
						</button>
					</div>
				</section>
			) : (
				<ul className="project-grid">
					{list.map((p) => (
						<li key={p.id}>
							<Link to={`/app/project/${p.id}`} className="project-card">
								<ProjectCardMenu
									projectId={p.id}
									projectName={p.name}
									onDelete={deleteProject}
									onRename={async (name) => {
										const saved = await renameProject(p.id, name);
										setProjects((rows) => (rows ?? []).map((row) => (row.id === p.id ? { ...row, name: saved.name } : row)));
									}}
									onDeleted={() => setProjects((rows) => (rows ?? []).filter((row) => row.id !== p.id))}
								/>
								<span className="project-card__thumb" aria-hidden>
									<i />
									<span />
									<i />
									<span />
									<i />
								</span>
								<span className="project-card__name">{p.name}</span>
								{formatUpdated(p.updatedAt) ? (
									<span className="project-card__meta">Edited {formatUpdated(p.updatedAt)}</span>
								) : null}
							</Link>
						</li>
					))}
					<li>
						<button type="button" className="project-card project-card--new" onClick={() => setDialog(true)}>
							<span aria-hidden>+</span>
							New project
						</button>
					</li>
				</ul>
			)}

			{dialog ? <NewProjectDialog onClose={() => setDialog(false)} /> : null}
		</div>
	);
}
