import { useEffect, useState } from 'react';
import type { DesignDevice } from '@bareframe/designer-core';
import { useReview } from '../../app/ReviewContext';
import { useAuth } from '../../auth/AuthContext';
import { AppReviewPanel } from '../../pages/app/AppReviewPanel';
import { useAppCanvasChrome } from '../AppCanvasChrome';
import { PageDesigner } from '../pages/PageDesigner';
import { PagesList } from '../pages/PagesList';
import { PanelTabs, type PanelName } from '../pages/PanelTabs';
import { useDesigner } from '../store';
import { FlowMapCanvas } from './FlowMapCanvas';
import { FlowMapContextMenu, type ContextMenuState } from './FlowMapContextMenu';
import { FlowMapToolbar, type WorkspaceView } from './FlowMapToolbar';
import { JourneyPanel } from './JourneyPanel';
import { PrototypePlayer } from './PrototypePlayer';
import { useScreenDesigns } from './useScreenDesigns';
import './flow-map-ui.css';
import '../pages/page-designer.css';

type Props = {
	readOnly?: boolean;
	openPrototypeOnMount?: boolean;
	prototypeStartFrameId?: string | null;
	prototypeOnly?: boolean;
};

/** A project: design pages from Bareframe components, then lay them out as a journey. */
export function FlowMapProjectWorkspace({ readOnly, openPrototypeOnMount, prototypeStartFrameId, prototypeOnly }: Props) {
	const { state, dispatch } = useDesigner();
	const { project, ui } = state;
	const chrome = useAppCanvasChrome();
	const review = useReview();
	const { status: authStatus } = useAuth();
	const [view, setView] = useState<WorkspaceView>(readOnly ? 'journey' : 'design');
	const [device, setDevice] = useState<DesignDevice>(() => (readOnly || window.innerWidth <= 820 ? 'phone' : 'desktop'));
	const [playing, setPlaying] = useState(Boolean(openPrototypeOnMount));
	const [checkOpen, setCheckOpen] = useState(false);
	const [panel, setPanel] = useState<PanelName | null>(() => (window.innerWidth <= 700 ? 'add' : null));
	const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
	const { designsByKey } = useScreenDesigns(readOnly || chrome.draft ? undefined : chrome.projectId);
	const cloudProjectId = !readOnly && !chrome.draft && authStatus === 'authenticated' ? chrome.projectId : undefined;
	const loaded = Boolean(state.remote);
	const opening = !readOnly && Boolean(chrome.projectId) && (authStatus === 'loading' || (Boolean(cloudProjectId ?? chrome.draft) && !loaded));

	// Open where the work is: a project that already has a journey starts there, at the size it was made for.
	useEffect(() => {
		if (readOnly || !loaded) return;
		setView(project.connectors.length > 0 ? 'journey' : 'design');
		const platform = project.productBrief?.platforms?.[0] ?? project.productBrief?.platform;
		if (platform) setDevice(platform === 'tablet' ? 'tablet' : platform === 'desktop' ? 'desktop' : 'phone');
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [loaded, readOnly]);

	useEffect(() => {
		if (prototypeStartFrameId) dispatch({ type: 'setPrototypeEntryFrame', frameId: prototypeStartFrameId });
	}, [dispatch, prototypeStartFrameId]);

	useEffect(() => {
		if (readOnly) return;
		const onKey = (e: KeyboardEvent) => {
			if ((e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable="true"]')) return;
			if (!(e.metaKey || e.ctrlKey) || e.altKey || e.key.toLowerCase() !== 'z') return;
			e.preventDefault();
			dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [dispatch, readOnly]);

	// Leaving would lose an edit still on its way to the server, or one this browser can't store.
	useEffect(() => {
		const waiting = cloudProjectId && ui.save && ui.save !== 'saved' && ui.save !== 'load-failed';
		if (!waiting && ui.save !== 'browser-failed') return;
		const warn = (e: BeforeUnloadEvent) => e.preventDefault();
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [cloudProjectId, ui.save]);

	const openPage = (pageId: string) => {
		dispatch({ type: 'selectPage', pageId });
		setView('design');
	};

	if (prototypeOnly) {
		return playing ? (
			<PrototypePlayer onExit={() => setPlaying(false)} readOnly />
		) : (
			<div className="share-loading" role="status" data-testid="share-play-loading">
				Opening prototype…
			</div>
		);
	}

	if (opening) {
		return (
			<div className="share-loading" role={ui.save === 'load-failed' ? 'alert' : 'status'} data-testid="project-opening">
				{ui.save === 'load-failed' ? (
					<>
						We couldn’t open this project.
						<button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
							Try again
						</button>
					</>
				) : (
					'Opening project…'
				)}
			</div>
		);
	}

	const canCheck = !readOnly && Boolean(cloudProjectId) && Boolean(review);
	const pagesList = <PagesList view={view} onOpenPage={openPage} />;

	const tabs = (
		<PanelTabs
			panel={panel}
			addLabel={view === 'design' ? 'Blocks' : 'Pages'}
			onChange={(next) => {
				setPanel(next);
				if (next) setCheckOpen(false);
			}}
		/>
	);

	const canvas = (
		<FlowMapCanvas
			projectId={cloudProjectId}
			previewDevice={device}
			previewDesigns={designsByKey}
			productDescription={project.productBrief?.description ?? project.name}
			readOnly={readOnly}
			onContextMenuChange={setContextMenu}
			onOpenPage={readOnly ? undefined : openPage}
		/>
	);

	return (
		<div className="flow-map-workspace" data-testid="flow-map-workspace" data-view={view}>
			<FlowMapToolbar
				view={view}
				onViewChange={setView}
				device={device}
				onDeviceChange={setDevice}
				onPlay={() => setPlaying(true)}
				readOnly={readOnly}
				onCheck={canCheck ? () => {
					setPanel(null);
					setCheckOpen((v) => !v);
				} : undefined}
				checkOpen={checkOpen}
			/>
			<div className={`workspace-body${canCheck && checkOpen ? ' workspace-body--check' : ''}`}>
				{readOnly ? (
					<div className="flow-map-stage">{canvas}</div>
				) : view === 'design' ? (
					<PageDesigner device={device} designs={designsByKey} projectId={cloudProjectId} pagesList={pagesList} panel={panel} onPanelChange={setPanel} tabs={tabs} />
				) : (
					<div className="journey" data-panel={panel ?? undefined}>
						{tabs}
						<div className="workspace-side">{pagesList}</div>
						<div className="flow-map-stage">{canvas}</div>
						<aside className="workspace-inspector" aria-label="Page on the journey">
							<JourneyPanel onOpenPage={openPage} />
						</aside>
					</div>
				)}
				{canCheck && checkOpen ? <AppReviewPanel onClose={() => setCheckOpen(false)} onOpenPage={openPage} /> : null}
			</div>
			{playing ? <PrototypePlayer onExit={() => setPlaying(false)} viewportKind={device} onViewportKindChange={setDevice} previewDesigns={designsByKey} readOnly={readOnly} /> : null}
			<FlowMapContextMenu
				menu={contextMenu}
				onClose={() => setContextMenu(null)}
				readOnly={readOnly}
				onOpen={openPage}
				onRename={(frameId, current) => {
					const next = window.prompt('Page name', current)?.trim();
					if (next && next !== current) dispatch({ type: 'renameFrame', frameId, name: next });
				}}
			/>
		</div>
	);
}
