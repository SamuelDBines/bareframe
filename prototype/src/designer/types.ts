import type { ThemeId } from '../theme/themes';
import type { LinkRule, ProductBrief, SampleDetails, ScreenBrief } from '@bareframe/designer-core';
import type { MatrixLayout } from './frameLayout';

export type { LinkRule, ProductBrief, SampleDetails, ScreenBrief };

export type BreakpointId = 'base' | 'sm' | 'md' | 'lg' | 'xl';

export type DeviceCategory = 'phone' | 'tablet' | 'desktop' | 'custom';

export type DevicePreset = {
	id: string;
	label: string;
	width: number;
	height: number;
	category: DeviceCategory;
	breakpointId: BreakpointId;
};

export type LayoutMode = 'free' | 'stack' | 'row' | 'column' | 'grid';

export type SizingMode = 'fixed' | 'fill' | 'hug' | 'percent';

export type ImageShape = 'wide' | 'square' | 'tall' | 'banner' | 'video';

/** The columns blocks line up to when they are dragged or resized. */
export type GridSettings = { columns: number; gap: number };

export type LayoutModel = {
	mode: LayoutMode;
	gap: number;
	padding: [number, number, number, number];
	align: 'start' | 'center' | 'end' | 'stretch';
	justify: 'start' | 'center' | 'end' | 'space-between';
	widthMode: SizingMode;
	heightMode: SizingMode;
	width?: number;
	height?: number;
	minWidth?: number;
	maxWidth?: number;
	/** Rows only: a grid with this many columns, which its blocks sit on. */
	columns?: number;
	/** In a grid: how many columns wide, and which one to start at (left out, the next free one). */
	span?: number;
	start?: number;
};

export type StyleModel = {
	fillToken?: string;
	textColorToken?: string;
	radius?: number;
};

export type DesignNode = {
	id: string;
	name: string;
	type:
		| 'frame-root'
		| 'stack'
		| 'row'
		| 'column'
		| 'section'
		| 'text'
		| 'instance'
		| 'image';
	parentId: string | null;
	children: string[];
	instance?: {
		definitionId: string;
		variantKey: string;
		props?: Record<string, unknown>;
		/** What the prototype types into this field. Left out, it is guessed from the label. */
		example?: string;
	};
	image?: {
		/** Left out, a placeholder is drawn. */
		assetId?: string;
		alt?: string;
		shape?: ImageShape;
	};
	content?: { text?: string; textTag?: 'h1' | 'h2' | 'h3' | 'p' };
	layout: LayoutModel;
	style?: StyleModel;
	overrides?: Partial<Record<BreakpointId, { layout?: Partial<LayoutModel> }>>;
	visibility?: Partial<Record<BreakpointId, boolean>>;
};

export type Page = {
	id: string;
	name: string;
	routePath: string;
	rootNodeId: string;
	nodes: Record<string, DesignNode>;
	/** What this screen is for, from "Describe your product". */
	brief?: ScreenBrief;
	/** Laid out in the page designer: show its own content, never a generated or template preview. */
	handEdited?: boolean;
};

export type Frame = {
	id: string;
	name: string;
	pageId: string;
	x: number;
	y: number;
	width: number;
	height: number;
	devicePresetId: string;
	heightMode: 'fixed' | 'hug';
	themeId?: ThemeId;
	trialId?: string;
	frameSetId?: string;
	ghost?: boolean;
	readOnly?: boolean;
	landscape?: boolean;
};

export type StyleTrial = {
	id: string;
	name: string;
	pageId: string;
	baseThemeId: ThemeId;
	tokenOverrides: Record<string, string>;
	variantSwaps: { nodeId: string; variantKey: string }[];
	status: 'draft' | 'promoted' | 'discarded';
};

export type CompareMode =
	| { kind: 'devices'; pageId: string; tempFrameIds: string[] }
	| { kind: 'themes'; sourceFrameId: string; themeIds: ThemeId[]; ghostFrameIds: string[] }
	| {
			kind: 'matrix';
			pageId: string;
			themeIds: ThemeId[];
			devicePresetIds: string[];
			ghostFrameIds: string[];
			layout?: MatrixLayout;
		}
	| { kind: 'trials'; pageId: string; frameIds: string[] };

export type Connector = {
	id: string;
	fromFrameId: string;
	toFrameId: string;
	label?: string;
	trigger?: string;
	fromNodeId?: string;
	/** Several links can leave one button, each with its own rule. */
	when?: LinkRule;
};

export type Annotation = {
	id: string;
	frameId: string;
	kind: 'callout' | 'arrow' | 'box' | 'note';
	target:
		| { kind: 'node'; nodeId: string }
		| { kind: 'rect'; x: number; y: number; w: number; h: number };
	index?: number;
	text: string;
};

export type DesignerProject = {
	id: string;
	name: string;
	defaultThemeId: ThemeId;
	grid?: GridSettings;
	pages: Page[];
	frames: Frame[];
	trials: StyleTrial[];
	customTokenOverrides: Record<string, string>;
	canvas: { x: number; y: number; zoom: number };
	connectors: Connector[];
	annotations: Annotation[];
	/** When set, prototype player starts on this screen instead of inferring from connectors. */
	prototypeEntryFrameId?: string | null;
	/** The description the flow was generated from. */
	productBrief?: ProductBrief;
	/** Details the prototype fills fields in with. */
	sample?: SampleDetails;
};

export type EditScope = 'base' | 'breakpoint';

export type DesignerUiState = {
	save?: SaveState;
	activePageId: string;
	selectedFrameId: string | null;
	selectedNodeId: string | null;
	editScope: EditScope;
	compare: CompareMode | null;
	assistantOpen: boolean;
	panning: boolean;
	/** Viewport camera; kept out of undo/history and not deep-cloned on pan/zoom. */
	camera: { x: number; y: number; zoom: number };
	mobilePanel: 'none' | 'left' | 'right';
};

/** Where the open project's latest edit has got to. */
export type SaveState = 'saved' | 'saving' | 'failed' | 'conflict' | 'load-failed' | 'in-browser' | 'browser-failed';

export type DesignerState = {
	project: DesignerProject;
	ui: DesignerUiState;
	history: DesignerProject[];
	historyIndex: number;
	/** Last project written by the server (e.g. an AI-generated flow) and its version, for cloud sync. */
	remote?: { version: number; project: DesignerProject };
	/** The last mergeable edit, so a burst of typing or a drag undoes as one step. */
	merge?: { key: string; at: number };
};
