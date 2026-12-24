import { useCallback, useEffect, useRef } from 'react';
import { useAuth } from '../auth/AuthContext';
import { buildDemoReviewProject } from './demoReviewProject';
import {
	fetchProject,
	fromProjectDocument,
	saveLocalProject,
	saveProjectDocument,
	subscribeProjectEvents,
	toProjectDocument,
	loadLocalProject,
} from './projectApi';
import { useDesigner } from './store';
import { ApiError } from '../app/apiError';
import type { ProjectDocument } from '@bareframe/designer-core';

type Props = {
	projectId?: string;
	readOnly?: boolean;
	demoReview?: boolean;
	initialDocument?: ProjectDocument | null;
};

export function DesignerCloudSync({
	projectId,
	readOnly,
	demoReview,
	initialDocument,
}: Props) {
	const { status } = useAuth();
	const { state, dispatch } = useDesigner();
	const versionRef = useRef(1);
	const savingRef = useRef(false);
	/** The cloud project has arrived: until then the canvas holds a placeholder that must not be saved. */
	const loadedRef = useRef(false);
	const projectRef = useRef(state.project);
	projectRef.current = state.project;
	const mode =
		readOnly || demoReview
			? 'static'
			: status === 'loading' && projectId
				? 'waiting'
				: status === 'authenticated' && projectId
					? 'cloud'
					: 'local';

	useEffect(() => {
		let cancelled = false;
		(async () => {
			if (demoReview) {
				const demo = buildDemoReviewProject();
				if (!cancelled) {
					dispatch({ type: 'hydrateProject', project: demo });
				}
				return;
			}
			if (initialDocument) {
				if (!cancelled) {
					dispatch({ type: 'hydrateProject', project: fromProjectDocument(initialDocument) });
				}
				return;
			}
			if (mode === 'waiting') return;
			if (mode === 'cloud' && projectId) {
				loadedRef.current = false;
				try {
					const remote = await fetchProject(projectId);
					if (cancelled) return;
					versionRef.current = remote.version;
					loadedRef.current = true;
					dispatch({
						type: 'hydrateProject',
						project: fromProjectDocument(remote.document),
						remoteVersion: remote.version,
					});
				} catch (err) {
					console.warn('Failed to load cloud project', err);
					if (!cancelled) dispatch({ type: 'setSaveState', save: 'load-failed' });
				}
				return;
			}
			const local = loadLocalProject();
			if (local && !cancelled) {
				versionRef.current = local.version;
				dispatch({ type: 'hydrateProject', project: fromProjectDocument(local.document) });
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [dispatch, demoReview, initialDocument, mode, projectId]);

	useEffect(() => {
		if (mode !== 'cloud' || !projectId || readOnly) return;
		return subscribeProjectEvents(projectId, async (version) => {
			// Our own saves echo back, sometimes late: an old version must not replace newer edits.
			if (version <= versionRef.current || savingRef.current) return;
			try {
				const remote = await fetchProject(projectId);
				versionRef.current = remote.version;
				dispatch({
					type: 'hydrateProject',
					project: fromProjectDocument(remote.document),
					remoteVersion: remote.version,
					preserveSelection: true,
				});
			} catch (err) {
				console.error('Live sync refresh failed', err);
			}
		});
	}, [dispatch, mode, projectId, readOnly]);

	// A document the server just wrote (AI flow generation) is already saved: adopt its version.
	useEffect(() => {
		if (state.remote && state.remote.version > versionRef.current) versionRef.current = state.remote.version;
	}, [state.remote]);

	const saveToCloud = useCallback(async () => {
		// One save at a time; an edit made meanwhile is picked up when this one finishes.
		if (savingRef.current || !projectId) return;
		savingRef.current = true;
		dispatch({ type: 'setSaveState', save: 'saving' });
		try {
			let saved;
			do {
				saved = projectRef.current;
				versionRef.current = await saveProjectDocument(projectId, saved, versionRef.current);
			} while (projectRef.current !== saved);
			dispatch({ type: 'setSaveState', save: 'saved' });
		} catch (err) {
			console.warn('Cloud save failed', err);
			const conflict = err instanceof ApiError && err.status === 409;
			dispatch({ type: 'setSaveState', save: conflict ? 'conflict' : 'failed' });
		} finally {
			savingRef.current = false;
		}
	}, [dispatch, projectId]);

	useEffect(() => {
		if (readOnly || demoReview || mode === 'static' || mode === 'waiting') return;
		if (state.remote?.project === state.project) return;
		const timer = window.setTimeout(() => {
			if (mode === 'cloud') {
				if (loadedRef.current) void saveToCloud();
				return;
			}
			saveLocalProject(toProjectDocument(state.project), versionRef.current);
		}, 800);
		return () => window.clearTimeout(timer);
	}, [demoReview, mode, readOnly, saveToCloud, state.project, state.remote]);

	return null;
}
