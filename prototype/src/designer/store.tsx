import {
	createContext,
	useCallback,
	useContext,
	useMemo,
	useReducer,
	useRef,
	type ReactNode,
} from 'react';
import type { ThemeId } from '../theme/themes';
import { breakpointForWidth } from './breakpoints';
import { deviceDimensions, DUPLICATE_TO_DEVICES_DEFAULT, getDevicePreset } from './devicePresets';
import {
	autoPlaceFrame,
	boundsForFrames,
	cameraToFitBounds,
	findPlacementBesideCluster,
	layoutCompareMatrix,
	relayoutFrameSet,
} from './frameLayout';
import {
	buildPage,
	FLOW_CARD_GAP_X,
	FLOW_CARD_WIDTH,
	FLOW_ORIGIN_X,
	FLOW_ORIGIN_Y,
	type BlockTree,
	type DesignDevice,
	questionKey,
} from '@bareframe/designer-core';
import { FLOW_CARD_SIZES, boundsForFlowMapFrames, displayFrames } from './flowmap/flowMapLayout';
import { starterProps } from './pages/blocks';
import { duplicatePageTree } from './flowmap/duplicatePage';
import { createEmptyDesignerProject, createInitialProject, PAGE_ID } from './initialProject';
import type {
	Annotation,
	CompareMode,
	DesignerProject,
	DesignerState,
	DesignNode,
	Frame,
	LayoutModel,
	Page,
	SaveState,
	StyleTrial,
} from './types';
import type { GridSettings, LinkRule, SampleDetails } from './types';
import { gridOf, regridPage } from './pages/grid';

function cloneProject(p: DesignerProject): DesignerProject {
	return JSON.parse(JSON.stringify(p)) as DesignerProject;
}

/** Edits with the same key inside this window (typing, dragging) undo as one step. */
const MERGE_WINDOW_MS = 1000;

function pushHistory(state: DesignerState, project: DesignerProject, mergeKey?: string): DesignerState {
	const next = cloneProject(project);
	const now = Date.now();
	const trimmed = state.history.slice(0, state.historyIndex + 1);
	const merges =
		mergeKey != null && trimmed.length > 1 && state.merge?.key === mergeKey && now - state.merge.at < MERGE_WINDOW_MS;
	if (merges) trimmed.pop();
	trimmed.push(next);
	if (trimmed.length > 50) trimmed.shift();
	return {
		...state,
		project: next,
		history: trimmed,
		historyIndex: trimmed.length - 1,
		merge: mergeKey != null ? { key: mergeKey, at: now } : undefined,
	};
}

/** A page's place on the journey, added after the last screen if it isn't there yet. */
function ensurePlaced(project: DesignerProject, pageId: string): Frame | null {
	const existing = project.frames.find((f) => f.pageId === pageId && !f.ghost);
	if (existing) return existing;
	const page = project.pages.find((p) => p.id === pageId);
	if (!page) return null;
	const placed = project.frames.filter((f) => !f.ghost && project.pages.some((p) => p.id === f.pageId));
	const last = placed.reduce<Frame | null>((a, f) => (!a || f.x > a.x ? f : a), null);
	const frame = frameForPage(page, {
		x: last ? last.x + FLOW_CARD_WIDTH + FLOW_CARD_GAP_X : FLOW_ORIGIN_X,
		y: last ? last.y : FLOW_ORIGIN_Y,
	});
	project.frames.push(frame);
	return frame;
}

function frameForPage(page: Page, at: { x: number; y: number }): Frame {
	const preset = getDevicePreset('iphone-15')!;
	const dim = deviceDimensions(preset);
	return {
		id: newId('frame'),
		name: page.name,
		pageId: page.id,
		x: at.x,
		y: at.y,
		width: dim.width,
		height: dim.height,
		devicePresetId: preset.id,
		heightMode: 'fixed',
	};
}

function routeFor(name: string) {
	return `/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

function blankPage(id: string, name: string): Page {
	const rootId = newId('node');
	return {
		id,
		name,
		routePath: routeFor(name),
		rootNodeId: rootId,
		handEdited: true,
		nodes: {
			[rootId]: {
				id: rootId,
				name: 'Page',
				type: 'stack',
				parentId: null,
				children: [],
				layout: {
					mode: 'stack',
					gap: 24,
					padding: [24, 24, 48, 24],
					align: 'stretch',
					justify: 'start',
					widthMode: 'fill',
					heightMode: 'hug',
				},
			},
		},
	};
}

/** "Sign in", then "Sign in 2": links and the AI tools tell pages apart by name. */
function uniqueName(pages: Page[], name: string) {
	const taken = new Set(pages.map((p) => p.name.toLowerCase()));
	if (!taken.has(name.toLowerCase())) return name;
	let n = 2;
	while (taken.has(`${name} ${n}`.toLowerCase())) n += 1;
	return `${name} ${n}`;
}

function fillPage(page: Page, blocks: BlockTree[]) {
	const { rootId, nodes } = buildPage(blocks, () => newId('node'), starterProps);
	Object.assign(page, { rootNodeId: rootId, nodes, handEdited: true });
}

function newId(prefix: string) {
	return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

type Action =
	| { type: 'undo' }
	| { type: 'redo' }
	| { type: 'selectFrame'; frameId: string | null }
	| { type: 'selectNode'; nodeId: string | null }
	| { type: 'selectPage'; pageId: string }
	| { type: 'setSaveState'; save: SaveState }
	| { type: 'renameProject'; name: string }
	| { type: 'addPage'; pageId: string; name: string; blocks?: BlockTree[] }
	/** Replace a page after an edit in the page designer. */
	| { type: 'setPage'; page: Page; selectedNodeId?: string | null; mergeKey?: string }
	| { type: 'renamePage'; pageId: string; name: string }
	| { type: 'duplicatePage'; pageId: string }
	| { type: 'deletePage'; pageId: string }
	/** Send people from a block on one page to another page; null removes the link. */
	| { type: 'linkBlockToPage'; pageId: string; nodeId: string; label: string; toPageId: string | null }
	/** Another place the same block can lead, when its rule fits. */
	| { type: 'addLinkRule'; pageId: string; nodeId: string; label: string; toPageId: string; when: LinkRule }
	| { type: 'setConnectorRule'; connectorId: string; when: LinkRule | null }
	| { type: 'setConnectorTarget'; connectorId: string; toPageId: string }
	/** Which button a link is pressed from; null for none. */
	| { type: 'setConnectorButton'; connectorId: string; nodeId: string | null; label?: string }
	| { type: 'setSample'; sample: SampleDetails }
	/** Follow one screen on the journey with a page that already exists. */
	| { type: 'connectToPage'; fromFrameId: string; toPageId: string; x: number; y: number }
	| { type: 'setEditScope'; scope: 'base' | 'breakpoint' }
	| { type: 'setCamera'; patch: Partial<DesignerProject['canvas']> }
	| { type: 'setMobilePanel'; panel: DesignerState['ui']['mobilePanel'] }
	| { type: 'moveFrame'; frameId: string; x: number; y: number }
	| { type: 'setFrameDevice'; frameId: string; presetId: string; landscape?: boolean }
	| { type: 'setFrameTheme'; frameId: string; themeId: ThemeId | null }
	| { type: 'setFrameSize'; frameId: string; width: number; height: number }
	| { type: 'duplicateFrameToDevices'; frameId: string; presetIds: string[] }
	| { type: 'addFrame'; pageId?: string; presetId?: string; x?: number; y?: number }
	| {
			type: 'addConnector';
			fromFrameId: string;
			toFrameId: string;
			label?: string;
			trigger?: string;
			fromNodeId?: string;
	  }
	| { type: 'deleteFrame'; frameId: string }
	| { type: 'duplicateFrame'; frameId: string }
	| { type: 'setPrototypeEntryFrame'; frameId: string | null }
	| { type: 'renameFrame'; frameId: string; name: string }
	| {
			type: 'addScreen';
			frameId: string;
			name: string;
			heading: string;
			body?: string;
			x: number;
			y: number;
			connectFrom?: { frameId: string; label: string };
			/** What is on it, instead of a heading and body. */
			blocks?: BlockTree[];
	  }
	| { type: 'addAnnotation'; annotation: Omit<Annotation, 'id'> & { id?: string } }
	| { type: 'deleteConnector'; connectorId: string }
	| { type: 'setConnectorLabel'; connectorId: string; label: string }
	| {
			type: 'linkNodeToScreen';
			fromFrameId: string;
			fromNodeId: string;
			toFrameId: string;
			label?: string;
	  }
	| { type: 'setDefaultTheme'; themeId: ThemeId }
	/** The columns pages are laid out on. Grids made with the old number follow. */
	| { type: 'setGrid'; grid: GridSettings }
	| { type: 'updateNodeLayout'; nodeId: string; layout: Partial<LayoutModel> }
	| { type: 'updateNodeContent'; nodeId: string; text: string }
	| { type: 'updateNodeVariant'; nodeId: string; variantKey: string }
	| { type: 'addComponent'; parentId: string; definitionId: string }
	| { type: 'setCompare'; compare: CompareMode | null }
	| { type: 'exitCompare' }
	| { type: 'makeCompareReal' }
	| { type: 'createStyleTrial'; frameId: string; name?: string }
	| { type: 'promoteTrial'; trialId: string; to: 'page' | 'new-theme' }
	| { type: 'setTrialToken'; token: string; value: string }
	| { type: 'setCustomToken'; token: string; value: string }
	| { type: 'assistantOpen'; open: boolean }
	| { type: 'applyAgentAction'; action: string; args?: Record<string, unknown> }
	| { type: 'hydrateProject'; project: DesignerProject; remoteVersion?: number; preserveSelection?: boolean };

function reducer(state: DesignerState, action: Action): DesignerState {
	switch (action.type) {
		case 'undo': {
			if (state.historyIndex <= 0) return state;
			const idx = state.historyIndex - 1;
			return { ...state, project: cloneProject(state.history[idx]), historyIndex: idx };
		}
		case 'redo': {
			if (state.historyIndex >= state.history.length - 1) return state;
			const idx = state.historyIndex + 1;
			return { ...state, project: cloneProject(state.history[idx]), historyIndex: idx };
		}
		case 'selectFrame':
			return { ...state, ui: { ...state.ui, selectedFrameId: action.frameId, selectedNodeId: null } };
		case 'selectNode':
			return { ...state, ui: { ...state.ui, selectedNodeId: action.nodeId } };
		case 'selectPage':
			if (action.pageId === state.ui.activePageId) return state;
			return { ...state, ui: { ...state.ui, activePageId: action.pageId, selectedNodeId: null } };
		case 'setSaveState':
			return state.ui.save === action.save ? state : { ...state, ui: { ...state.ui, save: action.save } };
		case 'setEditScope':
			return { ...state, ui: { ...state.ui, editScope: action.scope } };
		case 'setCamera': {
			return {
				...state,
				ui: {
					...state.ui,
					camera: { ...state.ui.camera, ...action.patch },
				},
				project: {
					...state.project,
					canvas: { ...state.project.canvas, ...action.patch },
				},
			};
		}
		case 'setMobilePanel':
			return { ...state, ui: { ...state.ui, mobilePanel: action.panel } };
		case 'assistantOpen':
			return { ...state, ui: { ...state.ui, assistantOpen: action.open } };
		case 'hydrateProject': {
			const project = cloneProject(action.project);
			const keepFrame =
				action.preserveSelection &&
				state.ui.selectedFrameId &&
				project.frames.some((f) => f.id === state.ui.selectedFrameId)
					? state.ui.selectedFrameId
					: null;
			return {
				...state,
				project,
				history: [project],
				historyIndex: 0,
				remote: action.remoteVersion != null ? { version: action.remoteVersion, project } : state.remote,
				ui: {
					...state.ui,
					activePageId: project.pages.some((p) => p.id === state.ui.activePageId)
						? state.ui.activePageId
						: (project.pages[0]?.id ?? state.ui.activePageId),
					selectedFrameId: keepFrame,
					selectedNodeId: null,
					mobilePanel: 'none',
					camera: { ...project.canvas },
				},
			};
		}
		default:
			break;
	}

	const project = cloneProject(state.project);
	const ui = state.ui;

	const commit = (p: DesignerProject, u = ui, mergeKey?: string) =>
		pushHistory({ ...state, ui: u }, p, mergeKey);

	switch (action.type) {
		case 'renameProject':
			project.name = action.name;
			return commit(project);
		case 'addPage': {
			const page = blankPage(action.pageId, uniqueName(project.pages, action.name));
			if (action.blocks) fillPage(page, action.blocks);
			project.pages.push(page);
			return commit(project, { ...ui, activePageId: page.id, selectedNodeId: null });
		}
		case 'setPage': {
			const i = project.pages.findIndex((p) => p.id === action.page.id);
			if (i < 0) return state;
			project.pages[i] = action.page;
			const selectedNodeId = action.selectedNodeId === undefined ? ui.selectedNodeId : action.selectedNodeId;
			return commit(project, { ...ui, selectedNodeId }, action.mergeKey);
		}
		case 'renamePage': {
			const page = project.pages.find((p) => p.id === action.pageId);
			if (!page) return state;
			page.name = action.name;
			for (const f of project.frames) if (f.pageId === page.id) f.name = action.name;
			return commit(project);
		}
		case 'duplicatePage': {
			const source = project.pages.find((p) => p.id === action.pageId);
			if (!source) return state;
			const copy: Page = { ...duplicatePageTree(source, `${source.name} copy`), handEdited: source.handEdited, brief: source.brief };
			project.pages.splice(project.pages.indexOf(source) + 1, 0, copy);
			return commit(project, { ...ui, activePageId: copy.id, selectedNodeId: null });
		}
		case 'deletePage': {
			if (!project.pages.some((p) => p.id === action.pageId)) return state;
			const gone = new Set(project.frames.filter((f) => f.pageId === action.pageId).map((f) => f.id));
			project.pages = project.pages.filter((p) => p.id !== action.pageId);
			project.frames = project.frames.filter((f) => !gone.has(f.id));
			project.connectors = project.connectors.filter((c) => !gone.has(c.fromFrameId) && !gone.has(c.toFrameId));
			project.annotations = project.annotations.filter((a) => !gone.has(a.frameId));
			if (project.prototypeEntryFrameId && gone.has(project.prototypeEntryFrameId)) project.prototypeEntryFrameId = null;
			return commit(project, {
				...ui,
				activePageId: ui.activePageId === action.pageId ? (project.pages[0]?.id ?? '') : ui.activePageId,
				selectedNodeId: null,
				selectedFrameId: ui.selectedFrameId && gone.has(ui.selectedFrameId) ? null : ui.selectedFrameId,
			});
		}
		case 'linkBlockToPage': {
			const frameIds = new Set(project.frames.filter((f) => f.pageId === action.pageId).map((f) => f.id));
			project.connectors = project.connectors.filter(
				(c) => !(frameIds.has(c.fromFrameId) && c.fromNodeId === action.nodeId && !c.when),
			);
			if (action.toPageId && action.toPageId !== action.pageId) {
				const from = ensurePlaced(project, action.pageId);
				const to = ensurePlaced(project, action.toPageId);
				if (!from || !to) return state;
				project.connectors.push({
					id: newId('conn'),
					fromFrameId: from.id,
					toFrameId: to.id,
					label: action.label,
					trigger: 'tap',
					fromNodeId: action.nodeId,
				});
			}
			return commit(project);
		}
		case 'addLinkRule': {
			const from = ensurePlaced(project, action.pageId);
			const to = ensurePlaced(project, action.toPageId);
			if (!from || !to || from === to) return state;
			project.connectors.push({ id: newId('conn'), fromFrameId: from.id, toFrameId: to.id, label: action.label, trigger: 'tap', fromNodeId: action.nodeId, when: action.when });
			return commit(project);
		}
		case 'setConnectorRule': {
			const c = project.connectors.find((x) => x.id === action.connectorId);
			if (!c) return state;
			// The paths out of one page share their question, so rewording it on one rewords it on all.
			const before = c.when && action.when && questionKey(c.when.question);
			for (const other of project.connectors) {
				if (before && other !== c && other.when && other.fromFrameId === c.fromFrameId && questionKey(other.when.question) === before) {
					other.when = { ...other.when, question: action.when!.question };
				}
			}
			if (action.when) c.when = action.when;
			else delete c.when;
			return commit(project, ui, action.when ? `rule:${action.connectorId}` : undefined);
		}
		case 'setConnectorTarget': {
			const c = project.connectors.find((x) => x.id === action.connectorId);
			const to = c && ensurePlaced(project, action.toPageId);
			if (!c || !to || to.id === c.fromFrameId) return state;
			c.toFrameId = to.id;
			return commit(project);
		}
		case 'setConnectorButton': {
			const c = project.connectors.find((x) => x.id === action.connectorId);
			if (!c) return state;
			c.fromNodeId = action.nodeId ?? undefined;
			if (action.label) c.label = action.label;
			return commit(project);
		}
		case 'setSample':
			project.sample = action.sample;
			return commit(project, ui, 'sample');
		case 'connectToPage': {
			let to = project.frames.find((f) => f.pageId === action.toPageId && !f.ghost);
			if (!to) {
				const page = project.pages.find((p) => p.id === action.toPageId);
				if (!page) return state;
				to = frameForPage(page, action);
				project.frames.push(to);
			}
			if (to.id === action.fromFrameId) return state;
			const target = to.id;
			if (!project.connectors.some((c) => c.fromFrameId === action.fromFrameId && c.toFrameId === target)) {
				project.connectors.push({
					id: newId('conn'),
					fromFrameId: action.fromFrameId,
					toFrameId: target,
					label: 'Continue',
					trigger: 'tap',
				});
			}
			return commit(project, { ...ui, selectedFrameId: target });
		}
		case 'moveFrame': {
			const f = project.frames.find((x) => x.id === action.frameId);
			if (f && !f.readOnly) {
				f.x = action.x;
				f.y = action.y;
			}
			return commit(project, ui, `move:${action.frameId}`);
		}
		case 'setFrameDevice': {
			const f = project.frames.find((x) => x.id === action.frameId);
			const preset = getDevicePreset(action.presetId);
			if (f && preset && !f.readOnly) {
				const dim = deviceDimensions(preset, action.landscape ?? f.landscape);
				f.devicePresetId = preset.id;
				f.width = dim.width;
				f.height = dim.height;
				f.landscape = action.landscape ?? f.landscape;
			}
			return commit(project);
		}
		case 'setFrameTheme': {
			const f = project.frames.find((x) => x.id === action.frameId);
			if (f && !f.readOnly) f.themeId = action.themeId ?? undefined;
			return commit(project);
		}
		case 'setFrameSize': {
			const f = project.frames.find((x) => x.id === action.frameId);
			if (f && !f.readOnly) {
				f.width = Math.max(280, action.width);
				f.height = Math.max(400, action.height);
				f.devicePresetId = 'custom';
			}
			return commit(project);
		}
		case 'setDefaultTheme':
			project.defaultThemeId = action.themeId;
			return commit(project);
		case 'setGrid': {
			const from = gridOf(project);
			project.grid = action.grid;
			project.pages = project.pages.map((p) => regridPage(p, from, action.grid));
			return commit(project, ui, 'grid');
		}
		case 'setCustomToken':
			project.customTokenOverrides[action.token] = action.value;
			return commit(project);
		case 'addFrame': {
			const pageId = action.pageId ?? ui.activePageId;
			const preset = getDevicePreset(action.presetId ?? 'iphone-15')!;
			const dim = deviceDimensions(preset);
			const place =
				action.x != null && action.y != null
					? { x: action.x, y: action.y }
					: autoPlaceFrame(project.frames, dim.width, dim.height);
			const frame: Frame = {
				id: newId('frame'),
				name: (action.pageId && project.pages.find((p) => p.id === action.pageId)?.name) || 'New frame',
				pageId,
				x: place.x,
				y: place.y,
				width: dim.width,
				height: dim.height,
				devicePresetId: preset.id,
				heightMode: 'fixed',
			};
			project.frames.push(frame);
			return commit(project, { ...ui, selectedFrameId: frame.id });
		}
		case 'addConnector': {
			if (action.fromFrameId === action.toFrameId) return state;
			const exists = project.connectors.some(
				(c) => c.fromFrameId === action.fromFrameId && c.toFrameId === action.toFrameId,
			);
			if (exists) return state;
			project.connectors.push({
				id: newId('conn'),
				fromFrameId: action.fromFrameId,
				toFrameId: action.toFrameId,
				label: action.label,
				trigger: action.trigger ?? 'tap',
				fromNodeId: action.fromNodeId,
			});
			return commit(project);
		}
		case 'linkNodeToScreen': {
			if (action.fromFrameId === action.toFrameId) return state;
			const existing = project.connectors.find(
				(c) => c.fromFrameId === action.fromFrameId && c.toFrameId === action.toFrameId,
			);
			if (existing) {
				existing.fromNodeId = action.fromNodeId;
				if (action.label) existing.label = action.label;
				project.connectors
					.filter((c) => c.id !== existing.id && !c.when && c.fromFrameId === action.fromFrameId && c.fromNodeId === action.fromNodeId)
					.forEach((c) => {
						delete c.fromNodeId;
					});
			} else {
				project.connectors
					.filter((c) => !c.when && c.fromFrameId === action.fromFrameId && c.fromNodeId === action.fromNodeId)
					.forEach((c) => {
						delete c.fromNodeId;
					});
				project.connectors.push({
					id: newId('conn'),
					fromFrameId: action.fromFrameId,
					toFrameId: action.toFrameId,
					label: action.label ?? 'Next',
					trigger: 'tap',
					fromNodeId: action.fromNodeId,
				});
			}
			return commit(project, { ...ui, selectedNodeId: action.fromNodeId });
		}
		case 'renameFrame': {
			const f = project.frames.find((x) => x.id === action.frameId);
			if (!f || f.readOnly) return state;
			f.name = action.name;
			// One page, one name: the pages list and the map stay in step.
			const page = project.pages.find((p) => p.id === f.pageId);
			if (page) {
				page.name = action.name;
				for (const other of project.frames) if (other.pageId === page.id) other.name = action.name;
			}
			return commit(project);
		}
		case 'addScreen': {
			const name = uniqueName(project.pages, action.name);
			const pageId = newId('page');
			const rootId = newId('node');
			const headingId = newId('node');
			const bodyId = newId('node');
			const stack = {
				mode: 'stack' as const,
				gap: 12,
				padding: [32, 24, 32, 24] as [number, number, number, number],
				align: 'stretch' as const,
				justify: 'start' as const,
				widthMode: 'fill' as const,
				heightMode: 'hug' as const,
			};
			const textLayout = { ...stack, padding: [0, 0, 0, 0] as [number, number, number, number] };
			project.pages.push({
				id: pageId,
				name,
				routePath: routeFor(name),
				rootNodeId: rootId,
				nodes: {
					[rootId]: { id: rootId, name: 'Page root', type: 'stack', parentId: null, children: [headingId, bodyId], layout: stack },
					[headingId]: { id: headingId, name: 'Heading', type: 'text', parentId: rootId, children: [], content: { text: action.heading, textTag: 'h2' }, layout: textLayout },
					[bodyId]: { id: bodyId, name: 'Body', type: 'text', parentId: rootId, children: [], content: { text: action.body ?? '', textTag: 'p' }, layout: textLayout },
				},
			});
			if (action.blocks) fillPage(project.pages[project.pages.length - 1]!, action.blocks);
			const preset = getDevicePreset('iphone-15')!;
			const dim = deviceDimensions(preset);
			project.frames.push({
				id: action.frameId,
				name,
				pageId,
				x: action.x,
				y: action.y,
				width: dim.width,
				height: dim.height,
				devicePresetId: preset.id,
				heightMode: 'fixed',
			});
			if (action.connectFrom) {
				project.connectors.push({
					id: newId('conn'),
					fromFrameId: action.connectFrom.frameId,
					toFrameId: action.frameId,
					label: action.connectFrom.label,
					trigger: 'tap',
				});
			}
			return commit(project, { ...ui, selectedFrameId: action.frameId });
		}
		case 'addAnnotation': {
			project.annotations.push({ ...action.annotation, id: action.annotation.id ?? newId('anno') });
			return commit(project);
		}
		case 'deleteConnector': {
			project.connectors = project.connectors.filter((c) => c.id !== action.connectorId);
			return commit(project);
		}
		case 'setConnectorLabel': {
			const c = project.connectors.find((x) => x.id === action.connectorId);
			if (!c) return state;
			c.label = action.label;
			return commit(project, ui, `label:${action.connectorId}`);
		}
		case 'deleteFrame': {
			project.frames = project.frames.filter((f) => f.id !== action.frameId);
			project.connectors = project.connectors.filter(
				(c) => c.fromFrameId !== action.frameId && c.toFrameId !== action.frameId,
			);
			project.annotations = project.annotations.filter((a) => a.frameId !== action.frameId);
			if (project.prototypeEntryFrameId === action.frameId) {
				project.prototypeEntryFrameId = null;
			}
			if (ui.compare) {
				/* exit compare if needed */
			}
			return commit(project, { ...ui, selectedFrameId: null });
		}
		case 'duplicateFrame': {
			const source = project.frames.find((f) => f.id === action.frameId);
			if (!source || source.readOnly) return state;
			const page = project.pages.find((p) => p.id === source.pageId);
			if (!page) return state;
			const copyName = `${source.name} copy`;
			const newPage = duplicatePageTree(page, copyName);
			project.pages.push(newPage);
			const newFrameId = newId('frame');
			project.frames.push({
				id: newFrameId,
				name: copyName,
				pageId: newPage.id,
				x: source.x + 48,
				y: source.y + 48,
				width: source.width,
				height: source.height,
				devicePresetId: source.devicePresetId,
				heightMode: source.heightMode,
				themeId: source.themeId,
				landscape: source.landscape,
			});
			return commit(project, { ...ui, selectedFrameId: newFrameId });
		}
		case 'setPrototypeEntryFrame': {
			if (action.frameId && !project.frames.some((f) => f.id === action.frameId)) return state;
			project.prototypeEntryFrameId = action.frameId;
			return commit(project);
		}
		case 'duplicateFrameToDevices': {
			const source = project.frames.find((f) => f.id === action.frameId);
			if (!source) return state;
			const frameSetId = source.frameSetId ?? newId('fs');
			source.frameSetId = frameSetId;
			for (const pid of action.presetIds) {
				if (pid === source.devicePresetId) continue;
				if (project.frames.some((f) => f.frameSetId === frameSetId && f.devicePresetId === pid))
					continue;
				const preset = getDevicePreset(pid);
				if (!preset) continue;
				const dim = deviceDimensions(preset);
				project.frames.push({
					id: newId('frame'),
					name: source.name,
					pageId: source.pageId,
					x: 0,
					y: 0,
					width: dim.width,
					height: dim.height,
					devicePresetId: pid,
					heightMode: source.heightMode,
					themeId: source.themeId,
					frameSetId,
				});
			}
			relayoutFrameSet(project.frames, frameSetId);
			return commit(project);
		}
		case 'updateNodeLayout': {
			const page = project.pages.find((p) => p.id === ui.activePageId);
			if (!page) return state;
			const node = page.nodes[action.nodeId];
			if (!node) return state;
			const bp = ui.editScope === 'breakpoint'
				? breakpointForWidth(
						project.frames.find((f) => f.id === ui.selectedFrameId)?.width ?? 393,
					)
				: null;
			if (bp && ui.editScope === 'breakpoint') {
				node.overrides = node.overrides ?? {};
				node.overrides[bp] = {
					...node.overrides[bp],
					layout: { ...node.overrides[bp]?.layout, ...action.layout },
				};
			} else {
				node.layout = { ...node.layout, ...action.layout };
			}
			return commit(project);
		}
		case 'updateNodeContent': {
			const page = project.pages.find((p) => p.id === ui.activePageId);
			const node = page?.nodes[action.nodeId];
			if (node) node.content = { ...node.content, text: action.text };
			return commit(project);
		}
		case 'updateNodeVariant': {
			const page = project.pages.find((p) => p.id === ui.activePageId);
			const node = page?.nodes[action.nodeId];
			if (node?.instance) node.instance.variantKey = action.variantKey;
			return commit(project);
		}
		case 'addComponent': {
			const page = project.pages.find((p) => p.id === ui.activePageId);
			if (!page) return state;
			const parent = page.nodes[action.parentId];
			if (!parent) return state;
			const id = newId('node');
			const labels: Record<string, string> = {
				button: 'Button',
				card: 'Card',
				input: 'Input',
				badge: 'Badge',
				alert: 'Alert',
			};
			const node: DesignNode = {
				id,
				name: labels[action.definitionId] ?? action.definitionId,
				type: 'instance',
				parentId: action.parentId,
				children: [],
				instance: {
					definitionId: action.definitionId,
					variantKey: 'primary',
					props: { children: 'Label' },
				},
				layout: {
					mode: 'stack',
					gap: 0,
					padding: [0, 0, 0, 0],
					align: 'start',
					justify: 'start',
					widthMode: 'hug',
					heightMode: 'hug',
				},
			};
			page.nodes[id] = node;
			parent.children.push(id);
			return commit(project, { ...ui, selectedNodeId: id });
		}
		case 'createStyleTrial': {
			const frame = project.frames.find((f) => f.id === action.frameId);
			if (!frame) return state;
			const trial: StyleTrial = {
				id: newId('trial'),
				name: action.name ?? `Trial ${project.trials.length + 1}`,
				pageId: frame.pageId,
				baseThemeId: frame.themeId ?? project.defaultThemeId,
				tokenOverrides: {},
				variantSwaps: [],
				status: 'draft',
			};
			project.trials.push(trial);
			const place = findPlacementBesideCluster(
				project.frames,
				frame.width,
				frame.height,
				{ x: frame.x, y: frame.y },
			);
			const trialFrame: Frame = {
				...frame,
				id: newId('frame'),
				x: place.x,
				y: place.y,
				trialId: trial.id,
				name: `${frame.name} (trial)`,
			};
			project.frames.push(trialFrame);
			return commit(project, { ...ui, selectedFrameId: trialFrame.id });
		}
		case 'setTrialToken': {
			const frame = project.frames.find((f) => f.id === ui.selectedFrameId);
			const trial = project.trials.find((t) => t.id === frame?.trialId);
			if (trial) trial.tokenOverrides[action.token] = action.value;
			return commit(project);
		}
		case 'promoteTrial': {
			const trial = project.trials.find((t) => t.id === action.trialId);
			if (!trial) return state;
			const page = project.pages.find((p) => p.id === trial.pageId);
			if (action.to === 'page' && page) {
				for (const swap of trial.variantSwaps) {
					const n = page.nodes[swap.nodeId];
					if (n?.instance) n.instance.variantKey = swap.variantKey;
				}
			}
			if (action.to === 'new-theme') {
				Object.assign(project.customTokenOverrides, trial.tokenOverrides);
			}
			trial.status = 'promoted';
			return commit(project);
		}
		case 'setCompare': {
			if (!action.compare) {
				return { ...state, ui: { ...ui, compare: null } };
			}
			const compareReq = action.compare;
			project.frames = project.frames.filter((f) => !f.ghost);
			if (compareReq.kind === 'themes') {
				const src = project.frames.find((f) => f.id === compareReq.sourceFrameId);
				if (!src) return state;
				const ghostFrameIds: string[] = [];
				const placed = [...project.frames];
				for (const themeId of compareReq.themeIds) {
					const gid = newId('ghost');
					ghostFrameIds.push(gid);
					const pos = findPlacementBesideCluster(placed, src.width, src.height, {
						x: src.x,
						y: src.y,
					});
					const ghost: Frame = {
						...src,
						id: gid,
						x: pos.x,
						y: pos.y,
						themeId,
						ghost: true,
						readOnly: true,
					};
					project.frames.push(ghost);
					placed.push(ghost);
				}
				return pushHistory(
					{ ...state, ui: { ...ui, compare: { ...compareReq, ghostFrameIds } } },
					project,
				);
			}
			if (compareReq.kind === 'devices') {
				const page = project.pages.find((p) => p.id === compareReq.pageId);
				if (!page) return state;
				const existing = project.frames.filter((f) => f.pageId === page.id && !f.ghost);
				const tempFrameIds: string[] = [];
				for (const pid of DUPLICATE_TO_DEVICES_DEFAULT) {
					if (existing.some((f) => f.devicePresetId === pid)) continue;
					const preset = getDevicePreset(pid)!;
					const dim = deviceDimensions(preset);
					const id = newId('temp');
					tempFrameIds.push(id);
					project.frames.push({
						id,
						name: page.name,
						pageId: page.id,
						x: 40,
						y: 40,
						width: dim.width,
						height: dim.height,
						devicePresetId: pid,
						heightMode: 'fixed',
						ghost: true,
						readOnly: true,
					});
				}
				return pushHistory(
					{
						...state,
						ui: { ...ui, compare: { ...compareReq, tempFrameIds } },
					},
					project,
				);
			}
			if (compareReq.kind === 'matrix') {
				const page = project.pages.find((p) => p.id === compareReq.pageId);
				if (!page) return state;
				const layout = layoutCompareMatrix(
					project.frames,
					page.id,
					compareReq.themeIds,
					compareReq.devicePresetIds,
					() => newId('ghost'),
				);
				return pushHistory(
					{
						...state,
						ui: {
							...ui,
							compare: { ...compareReq, ghostFrameIds: layout.cellFrames, layout },
						},
					},
					project,
				);
			}
			return { ...state, ui: { ...ui, compare: compareReq } };
		}
		case 'exitCompare': {
			project.frames = project.frames.filter((f) => !f.ghost);
			return commit(project, { ...ui, compare: null });
		}
		case 'makeCompareReal': {
			for (const f of project.frames) {
				if (f.ghost) {
					f.ghost = false;
					f.readOnly = false;
				}
			}
			return commit(project, { ...ui, compare: null });
		}
		case 'applyAgentAction': {
			const a = action.action;
			const args = action.args ?? {};
			if (a === 'create_frame') {
				return reducer(state, {
					type: 'addFrame',
					pageId: args.pageId as string,
					presetId: args.devicePresetId as string,
				});
			}
			if (a === 'duplicate_frame_to_devices') {
				return reducer(state, {
					type: 'duplicateFrameToDevices',
					frameId: args.frameId as string,
					presetIds: args.devicePresetIds as string[],
				});
			}
			if (a === 'set_frame_theme') {
				return reducer(state, {
					type: 'setFrameTheme',
					frameId: args.frameId as string,
					themeId: args.themeId as ThemeId | null,
				});
			}
			if (a === 'create_style_trial') {
				return reducer(state, {
					type: 'createStyleTrial',
					frameId: args.frameId as string,
					name: args.name as string,
				});
			}
			return state;
		}
		default:
			return state;
	}
}

export type DesignerBootstrap = 'demo' | 'empty';

function buildInitialState(seed: DesignerBootstrap): DesignerState {
	const project = seed === 'empty' ? createEmptyDesignerProject() : createInitialProject();
	return {
		project,
		ui: {
			activePageId: project.pages[0]?.id ?? PAGE_ID,
			selectedFrameId: project.frames[0]?.id ?? null,
			selectedNodeId: null,
			editScope: 'base',
			compare: null,
			assistantOpen: false,
			panning: false,
			camera: { ...project.canvas },
			mobilePanel: 'none',
		},
		history: [project],
		historyIndex: 0,
	};
}

type DesignerContextValue = {
	state: DesignerState;
	dispatch: React.Dispatch<Action>;
	fitAll: () => void;
	fitSelection: () => void;
};

const DesignerContext = createContext<DesignerContextValue | null>(null);

export function DesignerProvider({
	children,
	seed = 'demo',
}: {
	children: ReactNode;
	seed?: DesignerBootstrap;
}) {
	const [state, dispatch] = useReducer(reducer, seed, buildInitialState);
	const stateRef = useRef(state);
	stateRef.current = state;

	const getCanvasViewport = () => {
		const flowEl = document.querySelector('.flow-map-viewport');
		const el = flowEl ?? document.querySelector('.infinite-canvas');
		return {
			w: el?.clientWidth ?? Math.max(400, window.innerWidth - 560),
			h: el?.clientHeight ?? Math.max(300, window.innerHeight - 160),
		};
	};

	const fitAll = useCallback(() => {
		const { ui, project } = stateRef.current;
		const flowMap = Boolean(document.querySelector('.flow-map-viewport'));
		const frames = flowMap
			? project.frames.filter((f) => !f.ghost && project.pages.some((p) => p.id === f.pageId))
			: project.frames.filter((f) => f.ghost || f.pageId === ui.activePageId);
		// The flow map sizes cards for its preview device; fit what is actually drawn.
		const flowEl = document.querySelector<HTMLElement>('.flow-map-viewport');
		const cardSize = FLOW_CARD_SIZES[(flowEl?.dataset.cardDevice as DesignDevice | undefined) ?? 'phone'] ?? FLOW_CARD_SIZES.phone;
		let bounds = flowMap ? boundsForFlowMapFrames(displayFrames(frames, cardSize), cardSize) : boundsForFrames(frames);
		if (ui.compare?.kind === 'matrix' && ui.compare.layout) {
			const l = ui.compare.layout;
			const headerBounds = {
				x: l.originX,
				y: l.originY,
				w: l.headerW,
				h: l.headerH,
			};
			if (bounds) {
				bounds = {
					x: Math.min(bounds.x, headerBounds.x),
					y: Math.min(bounds.y, headerBounds.y),
					w: Math.max(bounds.x + bounds.w, headerBounds.x + l.headerW + 800) - Math.min(bounds.x, headerBounds.x),
					h: Math.max(bounds.y + bounds.h, l.originY + l.headerH + 400) - Math.min(bounds.y, headerBounds.y),
				};
			}
		}
		if (!bounds) return;
		const { w: viewW, h: viewH } = getCanvasViewport();
		const cam = cameraToFitBounds(bounds, viewW, viewH, flowMap ? 80 : 40);
		dispatch({ type: 'setCamera', patch: cam });
	}, []);

	const fitSelection = useCallback(() => {
		const f = stateRef.current.project.frames.find((fr) => fr.id === stateRef.current.ui.selectedFrameId);
		if (!f) {
			fitAll();
			return;
		}
		const { w: viewW, h: viewH } = getCanvasViewport();
		const cam = cameraToFitBounds(
			{
				x: f.x,
				y: f.y - 28,
				w: f.width,
				h: f.height + 28,
			},
			viewW,
			viewH,
			48,
		);
		dispatch({ type: 'setCamera', patch: cam });
	}, [fitAll]);

	const value = useMemo(
		() => ({ state, dispatch, fitAll, fitSelection }),
		[state, fitAll, fitSelection],
	);

	return <DesignerContext.Provider value={value}>{children}</DesignerContext.Provider>;
}

export function useDesigner() {
	const ctx = useContext(DesignerContext);
	if (!ctx) throw new Error('useDesigner requires DesignerProvider');
	return ctx;
}
