import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { friendlyError } from '../../app/apiError';
import { useAuth } from '../../auth/AuthContext';
import { SignInButton } from '../../components/SignInButton';
import { deleteProject, listProjects, renameProject, type ApiProjectSummary } from '../../designer/projectApi';
import { deleteDraft, moveDraftsToAccount, renameDraft, useDrafts } from '../../designer/drafts';
import { ProjectCardMenu } from './ProjectCardMenu';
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
	const signedIn = status === 'authenticated';
	const drafts = useDrafts();
	const [moving, setMoving] = useState(false);
	const [projects, setProjects] = useState<ApiProjectSummary[] | null>(null);
	const [loadError, setLoadError] = useState<string | null>(null);
	const [dialog, setDialog] = useState(false);

	const load = useCallback(() => {
		return listProjects()
			.then((rows) => setProjects(rows))
			.catch((e) => {
				setProjects([]);
				setLoadError(friendlyError(e, 'We couldn’t load your projects.'));
			});
	}, []);

	useEffect(() => {
		if (signedIn) void load();
	}, [load, signedIn]);

	async function tryMovingAgain() {
		setMoving(true);
		setLoadError(null);
		try {
			await moveDraftsToAccount();
		} catch (e) {
			setLoadError(friendlyError(e, 'We couldn’t move them to your account. They’re still safe in this browser.'));
		}
		await load();
		setMoving(false);
	}

	if (status === 'loading') {
		return (
			<div className="bx-page app-home" aria-busy="true">
				<div className="app-home__skeleton" />
			</div>
		);
	}

	if (!signedIn && drafts.length === 0) {
		return (
			<div className="bx-page app-home">
				<section className="app-empty" data-testid="app-signed-out">
					<EmptyMapArt />
					<h1>Start designing</h1>
					<p>No account needed. Your projects stay in this browser until you sign in, then move to your account.</p>
					<div className="app-empty__actions">
						<button type="button" className="btn btn-primary btn-lg" onClick={() => setDialog(true)} data-testid="new-project">
							New project
						</button>
						{status === 'unavailable' ? null : <SignInButton next="/app" className="btn btn-secondary btn-lg" />}
					</div>
					<p className="bx-hint app-empty__hint">
						{status === 'unavailable' ? 'Sign-in is unavailable right now, but you can still design here. ' : null}
						Or <Link to="/demo/journey-review">explore an example</Link>.
					</p>
				</section>
				{dialog ? <NewProjectDialog onClose={() => setDialog(false)} /> : null}
			</div>
		);
	}

	const list = [
		...drafts.map((d) => ({ ...d, draft: true })),
		...(signedIn ? (projects ?? []).map((p) => ({ ...p, draft: false })) : []),
	];
	const many = drafts.length > 1;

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

			{drafts.length ? (
				<div className="bx-notice bx-notice--accent app-home__drafts" role="status" data-testid="drafts-notice">
					<p>
						{many ? `${drafts.length} projects are` : 'One project is'} only in this browser.{' '}
						{signedIn ? null : `Sign in to keep ${many ? 'them' : 'it'} in your account.`}
					</p>
					{signedIn ? (
						<button type="button" className="btn btn-secondary btn-sm" disabled={moving} onClick={() => void tryMovingAgain()}>
							{moving ? 'Moving…' : 'Move to my account'}
						</button>
					) : status === 'unavailable' ? null : (
						<SignInButton next="/app" className="btn btn-secondary btn-sm" />
					)}
				</div>
			) : null}

			{loadError ? (
				<div className="bx-notice bx-notice--warn" role="alert" style={{ marginBottom: '1.5rem' }}>
					<span className="bx-notice__icon" aria-hidden>
						!
					</span>
					<p>{loadError}</p>
				</div>
			) : null}

			{signedIn && projects === null ? (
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
									onDelete={p.draft ? async (id) => deleteDraft(id) : deleteProject}
									onRename={async (name) => {
										if (p.draft) return renameDraft(p.id, name);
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
