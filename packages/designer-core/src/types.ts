export type ThemeId = string;

export type BreakpointId = 'base' | 'sm' | 'md' | 'lg' | 'xl';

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
	/** What this screen is for, from "Describe your product" (or edited by hand). */
	brief?: ScreenBrief;
	/** Laid out in the page designer: show its own content, never a generated or template preview. */
	handEdited?: boolean;
};

export type ScreenBrief = {
	/** Flow screen id; stays stable across regenerations so designs are kept. */
	key: string;
	purpose: string;
	keyContent: string[];
	states: ('default' | 'empty' | 'loading' | 'error' | 'success')[];
	/** When set, the screen was inserted from the template library. */
	templateId?: string;
	templateVariant?: string;
};

export type ProductBrief = {
	description: string;
	platform: 'mobile' | 'tablet' | 'desktop' | 'all';
	/** Devices chosen, when more specific than `platform` (e.g. mobile and desktop). */
	platforms?: ('mobile' | 'tablet' | 'desktop')[];
	updatedAt: string;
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

/** "Signed in?" "Yes": the link is only followed when that is the answer. */
export type LinkRule = { question: string; answer: string };

/** What the prototype fills fields in with. Anything left out has a made-up default. */
export type SampleDetails = Partial<Record<'name' | 'email' | 'phone' | 'address' | 'town' | 'postcode' | 'company' | 'card', string>>;

export type Connector = {
	id: string;
	fromFrameId: string;
	toFrameId: string;
	label?: string;
	trigger?: string;
	/** When set, prototype navigation is tied to this designed node (button, etc.). */
	fromNodeId?: string;
	/** Several links can leave one button, each with its own rule. */
	when?: LinkRule;
};

export type AnnotationTarget =
	| { kind: 'node'; nodeId: string }
	| { kind: 'rect'; x: number; y: number; w: number; h: number };

export type Annotation = {
	id: string;
	frameId: string;
	kind: 'callout' | 'arrow' | 'box' | 'note';
	target: AnnotationTarget;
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

export type ProjectDocument = {
	schemaVersion: 1;
	project: DesignerProject;
};
