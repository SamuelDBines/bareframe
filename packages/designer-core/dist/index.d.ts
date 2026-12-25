import { z } from 'zod';

type ThemeId = string;
type BreakpointId = 'base' | 'sm' | 'md' | 'lg' | 'xl';
type LayoutMode = 'free' | 'stack' | 'row' | 'column' | 'grid';
type SizingMode = 'fixed' | 'fill' | 'hug' | 'percent';
type ImageShape = 'wide' | 'square' | 'tall' | 'banner' | 'video';
/** The columns blocks line up to when they are dragged or resized. */
type GridSettings = {
    columns: number;
    gap: number;
};
type LayoutModel = {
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
type StyleModel = {
    fillToken?: string;
    textColorToken?: string;
    radius?: number;
};
type DesignNode = {
    id: string;
    name: string;
    type: 'frame-root' | 'stack' | 'row' | 'column' | 'section' | 'text' | 'instance' | 'image';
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
    content?: {
        text?: string;
        textTag?: 'h1' | 'h2' | 'h3' | 'p';
    };
    layout: LayoutModel;
    style?: StyleModel;
    overrides?: Partial<Record<BreakpointId, {
        layout?: Partial<LayoutModel>;
    }>>;
    visibility?: Partial<Record<BreakpointId, boolean>>;
};
type Page = {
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
type ScreenBrief = {
    /** Flow screen id; stays stable across regenerations so designs are kept. */
    key: string;
    purpose: string;
    keyContent: string[];
    states: ('default' | 'empty' | 'loading' | 'error' | 'success')[];
    /** When set, the screen was inserted from the template library. */
    templateId?: string;
    templateVariant?: string;
};
type ProductBrief = {
    description: string;
    platform: 'mobile' | 'tablet' | 'desktop' | 'all';
    /** Devices chosen, when more specific than `platform` (e.g. mobile and desktop). */
    platforms?: ('mobile' | 'tablet' | 'desktop')[];
    updatedAt: string;
};
type Frame = {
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
type StyleTrial = {
    id: string;
    name: string;
    pageId: string;
    baseThemeId: ThemeId;
    tokenOverrides: Record<string, string>;
    variantSwaps: {
        nodeId: string;
        variantKey: string;
    }[];
    status: 'draft' | 'promoted' | 'discarded';
};
/** "Signed in?" "Yes": the link is only followed when that is the answer. */
type LinkRule = {
    question: string;
    answer: string;
};
/** What the prototype fills fields in with. Anything left out has a made-up default. */
type SampleDetails = Partial<Record<'name' | 'email' | 'phone' | 'address' | 'town' | 'postcode' | 'company' | 'card', string>>;
type Connector = {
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
type AnnotationTarget = {
    kind: 'node';
    nodeId: string;
} | {
    kind: 'rect';
    x: number;
    y: number;
    w: number;
    h: number;
};
type Annotation = {
    id: string;
    frameId: string;
    kind: 'callout' | 'arrow' | 'box' | 'note';
    target: AnnotationTarget;
    index?: number;
    text: string;
};
type DesignerProject = {
    id: string;
    name: string;
    defaultThemeId: ThemeId;
    grid?: GridSettings;
    pages: Page[];
    frames: Frame[];
    trials: StyleTrial[];
    customTokenOverrides: Record<string, string>;
    canvas: {
        x: number;
        y: number;
        zoom: number;
    };
    connectors: Connector[];
    annotations: Annotation[];
    /** When set, prototype player starts on this screen instead of inferring from connectors. */
    prototypeEntryFrameId?: string | null;
    /** The description the flow was generated from. */
    productBrief?: ProductBrief;
    /** Details the prototype fills fields in with. */
    sample?: SampleDetails;
};
type ProjectDocument = {
    schemaVersion: 1;
    project: DesignerProject;
};

/**
 * Pages as plain nested blocks: what the palette, the homepage demo and people's own AI (over MCP)
 * all write, and the same shape comes back when a page is read.
 */
type LayoutPatch = Partial<LayoutModel>;
/** The looks a project can take. Each is a theme of @bareframe/react. */
declare const PAGE_THEMES: readonly ["light", "dark", "modern", "simple", "aurora", "oceanic", "nature", "desert", "sunrise", "retro", "sprint", "noir", "nebula", "future", "matrix"];
type PageTheme = (typeof PAGE_THEMES)[number];
/** Blocks that are only for one size, such as a menu button on phones. Left out, a block always shows. */
type ShowOn = 'phone' | 'larger';
declare const IMAGE_SHAPES: readonly ["wide", "square", "tall", "banner", "video"];
declare const DEFAULT_GRID: GridSettings;
declare const MAX_COLUMNS = 24;
/** `span` and `start` place a block on the grid it is directly inside. */
type BlockTree = {
    showOn?: ShowOn;
    span?: number;
    start?: number;
} & ({
    kind: 'text';
    tag: 'h1' | 'h2' | 'h3' | 'p';
    text: string;
} | {
    kind: 'component';
    slug: string;
    props?: Record<string, unknown>;
    layout?: LayoutPatch;
    example?: string;
}
/** Without an `assetId` a placeholder is drawn. */
 | {
    kind: 'image';
    assetId?: string;
    alt?: string;
    shape?: ImageShape;
} | {
    kind: 'row' | 'stack' | 'section';
    name?: string;
    children: BlockTree[];
    layout?: LayoutPatch;
    /** Rows only: whether it becomes one column on phones. Left out, it is worked out from the contents. */
    stackOnPhone?: boolean;
}
/** Blocks on columns. They become one column on phones, or two when `stackOnPhone` is false. */
 | {
    kind: 'grid';
    name?: string;
    columns?: number;
    children: BlockTree[];
    layout?: LayoutPatch;
    stackOnPhone?: boolean;
});
/** Equal widths for blocks that share a grid: up to four on a line. */
declare function evenSpan(count: number, columns: number): number;
declare function visibilityFor(showOn: ShowOn | undefined): DesignNode['visibility'];
declare function showOnOf(node: DesignNode): ShowOn | undefined;
type Fragment = {
    rootId: string;
    nodes: Record<string, DesignNode>;
};
/** Components that sit in a page, with the props worth setting. Overlays (modal, toast) are left out. */
declare const PAGE_COMPONENTS: Record<string, {
    name: string;
    props: string;
    hugs?: boolean;
}>;
declare const blockSchema: z.ZodType<BlockTree>;
/** Margins for a page that has something on it. */
declare const PAGE_PADDING: LayoutModel['padding'];
/** `["Small", "Large"]` as the `{ value, label }` pairs the components take. */
declare function toOptions(labels: string[]): {
    value: string;
    label: string;
}[];
/** `["Name"], [["Ava"]]` as the keyed columns and rows the table takes. */
declare function toTable(headers: string[], rows: unknown): {
    columns: {
        key: string;
        header: string;
    }[];
    rows: {
        [k: string]: string;
    }[];
};
/** Turn a block into page nodes with fresh ids. */
declare function buildFragment(tree: BlockTree, newId: () => string, starterProps?: (slug: string) => Record<string, unknown>, 
/** For grids that don't say their own columns or spacing. */
settings?: GridSettings): Fragment;
/** A whole page's blocks, inside a root with the usual margins. */
declare function buildPage(blocks: BlockTree[], newId: () => string, starterProps?: (slug: string) => Record<string, unknown>, grid?: GridSettings): Fragment;
/** A page's content as blocks, top to bottom: the reverse of `buildFragment`. */
declare function pageToBlocks(page: Page): BlockTree[];

declare const projectCommandSchema: z.ZodDiscriminatedUnion<"type", [z.ZodObject<{
    type: z.ZodLiteral<"add_frame">;
    pageId: z.ZodOptional<z.ZodString>;
    presetId: z.ZodOptional<z.ZodString>;
    name: z.ZodOptional<z.ZodString>;
    x: z.ZodOptional<z.ZodNumber>;
    y: z.ZodOptional<z.ZodNumber>;
    themeId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    type: "add_frame";
    name?: string | undefined;
    pageId?: string | undefined;
    presetId?: string | undefined;
    x?: number | undefined;
    y?: number | undefined;
    themeId?: string | null | undefined;
}, {
    type: "add_frame";
    name?: string | undefined;
    pageId?: string | undefined;
    presetId?: string | undefined;
    x?: number | undefined;
    y?: number | undefined;
    themeId?: string | null | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"add_screen">;
    pageId: z.ZodOptional<z.ZodString>;
    name: z.ZodString;
    routePath: z.ZodOptional<z.ZodString>;
    presetId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    type: "add_screen";
    pageId?: string | undefined;
    presetId?: string | undefined;
    routePath?: string | undefined;
}, {
    name: string;
    type: "add_screen";
    pageId?: string | undefined;
    presetId?: string | undefined;
    routePath?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"create_canvas">;
    name: z.ZodString;
    routePath: z.ZodOptional<z.ZodString>;
    presetId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    name: string;
    type: "create_canvas";
    presetId?: string | undefined;
    routePath?: string | undefined;
}, {
    name: string;
    type: "create_canvas";
    presetId?: string | undefined;
    routePath?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"add_component">;
    pageId: z.ZodString;
    parentNodeId: z.ZodString;
    slug: z.ZodString;
    variantKey: z.ZodOptional<z.ZodString>;
    props: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    index: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    type: "add_component";
    slug: string;
    pageId: string;
    parentNodeId: string;
    props?: Record<string, unknown> | undefined;
    variantKey?: string | undefined;
    index?: number | undefined;
}, {
    type: "add_component";
    slug: string;
    pageId: string;
    parentNodeId: string;
    props?: Record<string, unknown> | undefined;
    variantKey?: string | undefined;
    index?: number | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"add_image_node">;
    pageId: z.ZodString;
    parentNodeId: z.ZodString;
    assetId: z.ZodString;
    name: z.ZodOptional<z.ZodString>;
    alt: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "add_image_node";
    assetId: string;
    pageId: string;
    parentNodeId: string;
    name?: string | undefined;
    alt?: string | undefined;
}, {
    type: "add_image_node";
    assetId: string;
    pageId: string;
    parentNodeId: string;
    name?: string | undefined;
    alt?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"add_connector">;
    fromFrameId: z.ZodString;
    toFrameId: z.ZodString;
    label: z.ZodOptional<z.ZodString>;
    trigger: z.ZodOptional<z.ZodString>;
    fromNodeId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "add_connector";
    fromFrameId: string;
    toFrameId: string;
    label?: string | undefined;
    trigger?: string | undefined;
    fromNodeId?: string | undefined;
}, {
    type: "add_connector";
    fromFrameId: string;
    toFrameId: string;
    label?: string | undefined;
    trigger?: string | undefined;
    fromNodeId?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"update_connector">;
    connectorId: z.ZodString;
    label: z.ZodOptional<z.ZodString>;
    trigger: z.ZodOptional<z.ZodString>;
    fromNodeId: z.ZodOptional<z.ZodNullable<z.ZodString>>;
}, "strip", z.ZodTypeAny, {
    type: "update_connector";
    connectorId: string;
    label?: string | undefined;
    trigger?: string | undefined;
    fromNodeId?: string | null | undefined;
}, {
    type: "update_connector";
    connectorId: string;
    label?: string | undefined;
    trigger?: string | undefined;
    fromNodeId?: string | null | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"add_annotation">;
    frameId: z.ZodString;
    kind: z.ZodEnum<["callout", "arrow", "box", "note"]>;
    target: z.ZodUnion<[z.ZodObject<{
        kind: z.ZodLiteral<"node">;
        nodeId: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        kind: "node";
        nodeId: string;
    }, {
        kind: "node";
        nodeId: string;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"rect">;
        x: z.ZodNumber;
        y: z.ZodNumber;
        w: z.ZodNumber;
        h: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        kind: "rect";
        x: number;
        y: number;
        w: number;
        h: number;
    }, {
        kind: "rect";
        x: number;
        y: number;
        w: number;
        h: number;
    }>]>;
    text: z.ZodString;
    index: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    text: string;
    type: "add_annotation";
    kind: "callout" | "arrow" | "box" | "note";
    frameId: string;
    target: {
        kind: "node";
        nodeId: string;
    } | {
        kind: "rect";
        x: number;
        y: number;
        w: number;
        h: number;
    };
    index?: number | undefined;
}, {
    text: string;
    type: "add_annotation";
    kind: "callout" | "arrow" | "box" | "note";
    frameId: string;
    target: {
        kind: "node";
        nodeId: string;
    } | {
        kind: "rect";
        x: number;
        y: number;
        w: number;
        h: number;
    };
    index?: number | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"update_node">;
    pageId: z.ZodString;
    nodeId: z.ZodString;
    layout: z.ZodOptional<z.ZodObject<{
        mode: z.ZodOptional<z.ZodEnum<["free", "stack", "row", "column", "grid"]>>;
        gap: z.ZodOptional<z.ZodNumber>;
        padding: z.ZodOptional<z.ZodTuple<[z.ZodNumber, z.ZodNumber, z.ZodNumber, z.ZodNumber], null>>;
        align: z.ZodOptional<z.ZodEnum<["start", "center", "end", "stretch"]>>;
        justify: z.ZodOptional<z.ZodEnum<["start", "center", "end", "space-between"]>>;
        widthMode: z.ZodOptional<z.ZodEnum<["fixed", "fill", "hug", "percent"]>>;
        heightMode: z.ZodOptional<z.ZodEnum<["fixed", "fill", "hug", "percent"]>>;
        width: z.ZodOptional<z.ZodNumber>;
        height: z.ZodOptional<z.ZodNumber>;
        minWidth: z.ZodOptional<z.ZodNumber>;
        maxWidth: z.ZodOptional<z.ZodNumber>;
    }, "strict", z.ZodTypeAny, {
        mode?: "free" | "stack" | "row" | "column" | "grid" | undefined;
        gap?: number | undefined;
        padding?: [number, number, number, number] | undefined;
        align?: "start" | "center" | "end" | "stretch" | undefined;
        justify?: "start" | "center" | "end" | "space-between" | undefined;
        widthMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        maxWidth?: number | undefined;
        heightMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        width?: number | undefined;
        height?: number | undefined;
        minWidth?: number | undefined;
    }, {
        mode?: "free" | "stack" | "row" | "column" | "grid" | undefined;
        gap?: number | undefined;
        padding?: [number, number, number, number] | undefined;
        align?: "start" | "center" | "end" | "stretch" | undefined;
        justify?: "start" | "center" | "end" | "space-between" | undefined;
        widthMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        maxWidth?: number | undefined;
        heightMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        width?: number | undefined;
        height?: number | undefined;
        minWidth?: number | undefined;
    }>>;
    content: z.ZodOptional<z.ZodObject<{
        text: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        text?: string | undefined;
    }, {
        text?: string | undefined;
    }>>;
    variantKey: z.ZodOptional<z.ZodString>;
    props: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    name: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "update_node";
    pageId: string;
    nodeId: string;
    name?: string | undefined;
    props?: Record<string, unknown> | undefined;
    layout?: {
        mode?: "free" | "stack" | "row" | "column" | "grid" | undefined;
        gap?: number | undefined;
        padding?: [number, number, number, number] | undefined;
        align?: "start" | "center" | "end" | "stretch" | undefined;
        justify?: "start" | "center" | "end" | "space-between" | undefined;
        widthMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        maxWidth?: number | undefined;
        heightMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        width?: number | undefined;
        height?: number | undefined;
        minWidth?: number | undefined;
    } | undefined;
    variantKey?: string | undefined;
    content?: {
        text?: string | undefined;
    } | undefined;
}, {
    type: "update_node";
    pageId: string;
    nodeId: string;
    name?: string | undefined;
    props?: Record<string, unknown> | undefined;
    layout?: {
        mode?: "free" | "stack" | "row" | "column" | "grid" | undefined;
        gap?: number | undefined;
        padding?: [number, number, number, number] | undefined;
        align?: "start" | "center" | "end" | "stretch" | undefined;
        justify?: "start" | "center" | "end" | "space-between" | undefined;
        widthMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        maxWidth?: number | undefined;
        heightMode?: "fixed" | "fill" | "hug" | "percent" | undefined;
        width?: number | undefined;
        height?: number | undefined;
        minWidth?: number | undefined;
    } | undefined;
    variantKey?: string | undefined;
    content?: {
        text?: string | undefined;
    } | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"delete_node">;
    pageId: z.ZodString;
    nodeId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    type: "delete_node";
    pageId: string;
    nodeId: string;
}, {
    type: "delete_node";
    pageId: string;
    nodeId: string;
}>, z.ZodObject<{
    type: z.ZodLiteral<"design_pages">;
    journey: z.ZodObject<{
        pages: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodOptional<z.ZodString>;
            name: z.ZodString;
            blocks: z.ZodArray<z.ZodType<BlockTree, z.ZodTypeDef, BlockTree>, "many">;
        }, "strict", z.ZodTypeAny, {
            name: string;
            blocks: BlockTree[];
            id?: string | undefined;
        }, {
            name: string;
            blocks: BlockTree[];
            id?: string | undefined;
        }>, "many">>;
        links: z.ZodDefault<z.ZodArray<z.ZodObject<{
            button: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            when: z.ZodOptional<z.ZodObject<{
                question: z.ZodString;
                answer: z.ZodString;
            }, "strict", z.ZodTypeAny, {
                question: string;
                answer: string;
            }, {
                question: string;
                answer: string;
            }>>;
            from: z.ZodString;
            to: z.ZodString;
        }, "strict", z.ZodTypeAny, {
            from: string;
            to: string;
            button?: string | undefined;
            when?: {
                question: string;
                answer: string;
            } | undefined;
            label?: string | undefined;
        }, {
            from: string;
            to: string;
            button?: string | undefined;
            when?: {
                question: string;
                answer: string;
            } | undefined;
            label?: string | undefined;
        }>, "many">>;
        removeLinks: z.ZodDefault<z.ZodArray<z.ZodObject<{
            from: z.ZodString;
            to: z.ZodString;
        }, "strict", z.ZodTypeAny, {
            from: string;
            to: string;
        }, {
            from: string;
            to: string;
        }>, "many">>;
        start: z.ZodOptional<z.ZodString>;
        theme: z.ZodOptional<z.ZodEnum<["light", "dark", "modern", "simple", "aurora", "oceanic", "nature", "desert", "sunrise", "retro", "sprint", "noir", "nebula", "future", "matrix"]>>;
        sample: z.ZodOptional<z.ZodObject<Record<"name" | "email" | "phone" | "address" | "town" | "postcode" | "company" | "card", z.ZodOptional<z.ZodString>>, "strict", z.ZodTypeAny, {
            name?: string | undefined;
            email?: string | undefined;
            phone?: string | undefined;
            address?: string | undefined;
            town?: string | undefined;
            postcode?: string | undefined;
            company?: string | undefined;
            card?: string | undefined;
        }, {
            name?: string | undefined;
            email?: string | undefined;
            phone?: string | undefined;
            address?: string | undefined;
            town?: string | undefined;
            postcode?: string | undefined;
            company?: string | undefined;
            card?: string | undefined;
        }>>;
        grid: z.ZodOptional<z.ZodObject<{
            columns: z.ZodNumber;
            gap: z.ZodDefault<z.ZodNumber>;
        }, "strict", z.ZodTypeAny, {
            gap: number;
            columns: number;
        }, {
            columns: number;
            gap?: number | undefined;
        }>>;
    }, "strict", z.ZodTypeAny, {
        pages: {
            name: string;
            blocks: BlockTree[];
            id?: string | undefined;
        }[];
        links: {
            from: string;
            to: string;
            button?: string | undefined;
            when?: {
                question: string;
                answer: string;
            } | undefined;
            label?: string | undefined;
        }[];
        removeLinks: {
            from: string;
            to: string;
        }[];
        grid?: {
            gap: number;
            columns: number;
        } | undefined;
        start?: string | undefined;
        sample?: {
            name?: string | undefined;
            email?: string | undefined;
            phone?: string | undefined;
            address?: string | undefined;
            town?: string | undefined;
            postcode?: string | undefined;
            company?: string | undefined;
            card?: string | undefined;
        } | undefined;
        theme?: "light" | "dark" | "modern" | "simple" | "aurora" | "oceanic" | "nature" | "desert" | "sunrise" | "retro" | "sprint" | "noir" | "nebula" | "future" | "matrix" | undefined;
    }, {
        grid?: {
            columns: number;
            gap?: number | undefined;
        } | undefined;
        start?: string | undefined;
        sample?: {
            name?: string | undefined;
            email?: string | undefined;
            phone?: string | undefined;
            address?: string | undefined;
            town?: string | undefined;
            postcode?: string | undefined;
            company?: string | undefined;
            card?: string | undefined;
        } | undefined;
        pages?: {
            name: string;
            blocks: BlockTree[];
            id?: string | undefined;
        }[] | undefined;
        links?: {
            from: string;
            to: string;
            button?: string | undefined;
            when?: {
                question: string;
                answer: string;
            } | undefined;
            label?: string | undefined;
        }[] | undefined;
        removeLinks?: {
            from: string;
            to: string;
        }[] | undefined;
        theme?: "light" | "dark" | "modern" | "simple" | "aurora" | "oceanic" | "nature" | "desert" | "sunrise" | "retro" | "sprint" | "noir" | "nebula" | "future" | "matrix" | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    type: "design_pages";
    journey: {
        pages: {
            name: string;
            blocks: BlockTree[];
            id?: string | undefined;
        }[];
        links: {
            from: string;
            to: string;
            button?: string | undefined;
            when?: {
                question: string;
                answer: string;
            } | undefined;
            label?: string | undefined;
        }[];
        removeLinks: {
            from: string;
            to: string;
        }[];
        grid?: {
            gap: number;
            columns: number;
        } | undefined;
        start?: string | undefined;
        sample?: {
            name?: string | undefined;
            email?: string | undefined;
            phone?: string | undefined;
            address?: string | undefined;
            town?: string | undefined;
            postcode?: string | undefined;
            company?: string | undefined;
            card?: string | undefined;
        } | undefined;
        theme?: "light" | "dark" | "modern" | "simple" | "aurora" | "oceanic" | "nature" | "desert" | "sunrise" | "retro" | "sprint" | "noir" | "nebula" | "future" | "matrix" | undefined;
    };
}, {
    type: "design_pages";
    journey: {
        grid?: {
            columns: number;
            gap?: number | undefined;
        } | undefined;
        start?: string | undefined;
        sample?: {
            name?: string | undefined;
            email?: string | undefined;
            phone?: string | undefined;
            address?: string | undefined;
            town?: string | undefined;
            postcode?: string | undefined;
            company?: string | undefined;
            card?: string | undefined;
        } | undefined;
        pages?: {
            name: string;
            blocks: BlockTree[];
            id?: string | undefined;
        }[] | undefined;
        links?: {
            from: string;
            to: string;
            button?: string | undefined;
            when?: {
                question: string;
                answer: string;
            } | undefined;
            label?: string | undefined;
        }[] | undefined;
        removeLinks?: {
            from: string;
            to: string;
        }[] | undefined;
        theme?: "light" | "dark" | "modern" | "simple" | "aurora" | "oceanic" | "nature" | "desert" | "sunrise" | "retro" | "sprint" | "noir" | "nebula" | "future" | "matrix" | undefined;
    };
}>]>;
type ProjectCommand = z.infer<typeof projectCommandSchema>;
type CommandContext = {
    isValidComponentSlug: (slug: string) => boolean;
    newId: (prefix: string) => string;
};
type CommandResult = {
    document: ProjectDocument;
    effects: Record<string, unknown>;
};
declare class CommandError extends Error {
    code: string;
    constructor(message: string, code: string);
}
declare function parseProjectCommand(input: unknown): ProjectCommand;
declare function createEmptyProjectDocument(id: string, name: string, themeId: string | undefined, ctx: Pick<CommandContext, 'newId'>): ProjectDocument;
declare function applyProjectCommand(document: ProjectDocument, command: ProjectCommand, ctx: CommandContext): CommandResult;
type ImportScreenshotShot = {
    routePath: string;
    assetId?: string;
    error?: string;
    title?: string;
    url?: string;
};
type ImportScreenshotLink = {
    fromRoutePath: string;
    toRoutePath: string;
    label?: string;
    trigger?: string;
};
declare function applyImportScreenshots(document: ProjectDocument, shots: ImportScreenshotShot[], links: ImportScreenshotLink[], ctx: CommandContext, opts?: {
    pageId?: string;
}): CommandResult;

type DevicePreset = {
    id: string;
    label: string;
    width: number;
    height: number;
};
declare const DEFAULT_DEVICE_PRESETS: DevicePreset[];
declare function getDevicePreset(id: string): DevicePreset | undefined;
declare function deviceDimensions(preset: DevicePreset, landscape?: boolean): {
    width: number;
    height: number;
};

declare function autoPlaceFrame(allFrames: Frame[], width: number, height: number): {
    x: number;
    y: number;
};
/** Flow-map layout: place frames in a horizontal row with gaps. */
declare function layoutFramesInFlowRow(frames: Frame[], startX?: number, startY?: number): void;

/** Visible card width on the flow map (world units). */
declare const FLOW_CARD_WIDTH = 272;
declare const FLOW_THUMB_HEIGHT = 392;
declare const FLOW_LABEL_HEIGHT = 44;
declare const FLOW_CARD_HEIGHT: number;
declare const FLOW_CARD_GAP_X = 200;
declare const FLOW_CARD_GAP_Y = 96;
declare const FLOW_ORIGIN_X = 96;
declare const FLOW_ORIGIN_Y = 88;
type Edge = {
    fromFrameId: string;
    toFrameId: string;
};
/**
 * Layered (left-to-right) layout: each screen goes in the column after the
 * furthest screen that links to it; rows inside a column follow the order of
 * their parents so connectors cross as little as possible. Cycles are broken
 * at the back edge, so "Try again" loops don't push screens rightwards.
 */
declare function layeredFlowLayout(frameIds: string[], edges: Edge[], startX?: number, startY?: number): Map<string, {
    x: number;
    y: number;
}>;

/**
 * "Describe your product" → flow map. The AI returns a FlowSpec (screens and the links between
 * them); `repairFlowSpec` turns whatever came back into a valid spec or rejects it, and
 * `applyFlowSpec` writes it into a project document as pages, frames and connectors.
 */
declare const FLOW_PLATFORMS: readonly ["mobile", "tablet", "desktop", "all"];
type FlowPlatform = (typeof FLOW_PLATFORMS)[number];
/** Device preset used for flow-map frames; `all` maps screens on phone first. */
declare const FLOW_PLATFORM_PRESET: Record<FlowPlatform, string>;
/** Devices someone can pick for their product; more than one is stored as platform `all`. */
declare const FLOW_DEVICES: readonly ["mobile", "tablet", "desktop"];
type FlowDevice = (typeof FLOW_DEVICES)[number];
declare function platformForDevices(devices: readonly FlowDevice[]): FlowPlatform;
declare function devicesForPlatform(platform: FlowPlatform): FlowDevice[];
declare const SCREEN_STATES: readonly ["default", "empty", "loading", "error", "success"];
type ScreenState = (typeof SCREEN_STATES)[number];
type FlowScreen = {
    id: string;
    name: string;
    purpose: string;
    keyContent: string[];
    states: ScreenState[];
};
type FlowConnection = {
    from: string;
    to: string;
    trigger: string;
};
type FlowSpec = {
    screens: FlowScreen[];
    connections: FlowConnection[];
};
declare const FLOW_LIMITS: {
    readonly maxScreens: 24;
    readonly maxConnections: 60;
    readonly nameLength: 60;
    readonly purposeLength: 280;
    readonly keyContentItems: 8;
    readonly keyContentLength: 120;
    readonly triggerLength: 40;
    readonly descriptionLength: 4000;
    readonly instructionLength: 1000;
};
/** JSON shape shown to the model. */
declare const FLOW_SPEC_SCHEMA_HINT = "{\n  \"screens\": [\n    {\n      \"id\": \"kebab-case-id\",\n      \"name\": \"Short screen name\",\n      \"purpose\": \"One sentence: what the user does here\",\n      \"keyContent\": [\"main content or controls on the screen\"],\n      \"states\": [\"default\", \"empty\", \"loading\", \"error\", \"success\"]\n    }\n  ],\n  \"connections\": [{ \"from\": \"screen-id\", \"to\": \"screen-id\", \"trigger\": \"Button or action label\" }]\n}";
declare class FlowSpecError extends Error {
    issues: string[];
    constructor(message: string, issues: string[]);
}
declare function slugifyScreenId(value: string): string;
/**
 * Validate model output, repairing what can be repaired (missing ids, duplicate ids, unknown
 * states, links to screens that don't exist, over-long text) and recording each repair.
 * Throws FlowSpecError when nothing usable is left.
 */
declare function repairFlowSpec(raw: unknown): {
    spec: FlowSpec;
    repairs: string[];
};
/** Stable key linking a page to a flow screen id (pages added by hand use their page id). */
declare function screenKeyForPage(page: Page): string;
/** The current flow, in FlowSpec terms, for refine prompts. */
declare function flowSpecFromDocument(document: ProjectDocument): FlowSpec;
/** No real screens yet: no frames, or only untouched starter pages without content or links. */
declare function isEmptyFlow(document: ProjectDocument): boolean;
type ApplyFlowSpecOptions = {
    platform: FlowPlatform;
    /** The exact devices chosen; defaults to every device the platform covers. */
    platforms?: FlowDevice[];
    description: string;
    newId: (prefix: string) => string;
    now?: () => Date;
};
/**
 * Replace the project's flow with `spec`. Screens whose id matches an existing page (by brief key
 * or page id) keep that page and its design nodes; everything not in the spec is removed, along
 * with annotations on removed frames. Frames are laid out with the flow-map layered layout.
 */
declare function applyFlowSpec(document: ProjectDocument, spec: FlowSpec, options: ApplyFlowSpecOptions): {
    document: ProjectDocument;
    screenFrameIds: Record<string, string>;
};

/**
 * AI screen designs. The model returns a tree that may only use the components below: the
 * @bareframe/react components the canvas and prototype can render, plus layout containers and
 * text. `repairDesignSpec` drops anything else (raw HTML, invented components) and records it;
 * `designToNodes` turns the default state into page nodes.
 */
declare const DESIGN_DEVICES: readonly ["phone", "tablet", "desktop"];
type DesignDevice = (typeof DESIGN_DEVICES)[number];
/** Allowed components and their props (all strings). Keys match @bareframe/react component slugs. */
declare const DESIGN_COMPONENTS: {
    readonly button: {
        readonly props: readonly ["label", "variant"];
        readonly variants: readonly ["primary", "secondary", "ghost"];
    };
    readonly input: {
        readonly props: readonly ["label", "placeholder"];
        readonly variants: readonly [];
    };
    readonly card: {
        readonly props: readonly ["title", "body", "variant"];
        readonly variants: readonly ["outlined", "elevated", "ghost"];
    };
    readonly badge: {
        readonly props: readonly ["label", "variant"];
        readonly variants: readonly ["default", "success", "outline"];
    };
    readonly alert: {
        readonly props: readonly ["text", "variant"];
        readonly variants: readonly ["info", "success", "warning", "danger"];
    };
};
type DesignComponent = keyof typeof DESIGN_COMPONENTS;
declare const DESIGN_LAYOUTS: readonly ["stack", "row", "section"];
type DesignLayout = (typeof DESIGN_LAYOUTS)[number];
type DesignTreeNode = {
    type: DesignLayout;
    gap?: number;
    padding?: number;
    children: DesignTreeNode[];
} | {
    type: 'heading';
    text: string;
    level: 1 | 2 | 3;
} | {
    type: 'text';
    text: string;
} | {
    type: DesignComponent;
    props: Record<string, string>;
};
type DesignStateName = 'default' | 'empty' | 'loading' | 'error' | 'success';
type DesignSpec = {
    /** One tree per state; `default` is always present. */
    states: Partial<Record<DesignStateName, DesignTreeNode>> & {
        default: DesignTreeNode;
    };
};
declare const DESIGN_LIMITS: {
    readonly maxNodes: 80;
    readonly maxDepth: 6;
    readonly textLength: 240;
    readonly maxChildren: 24;
};
declare const DESIGN_SPEC_SCHEMA_HINT = "{\n  \"states\": {\n    \"default\": { \"type\": \"stack\", \"gap\": 16, \"padding\": 24, \"children\": [\n      { \"type\": \"heading\", \"level\": 1, \"text\": \"Screen title\" },\n      { \"type\": \"text\", \"text\": \"Supporting copy\" },\n      { \"type\": \"input\", \"props\": { \"label\": \"Email\", \"placeholder\": \"you@example.com\" } },\n      { \"type\": \"button\", \"props\": { \"label\": \"Continue\", \"variant\": \"primary\" } }\n    ] },\n    \"empty\": { \"...\": \"same shape; include only states the screen has\" }\n  }\n}\nAllowed \"type\" values ONLY: stack, row, section (layout, with children), heading, text,\nbutton {label, variant: primary|secondary|ghost}, input {label, placeholder},\ncard {title, body, variant: outlined|elevated|ghost}, badge {label, variant: default|success|outline},\nalert {text, variant: info|success|warning|danger}. No HTML, no other components.";
declare class DesignSpecError extends Error {
    issues: string[];
    constructor(message: string, issues: string[]);
}
declare function repairDesignSpec(raw: unknown, wantedStates?: DesignStateName[]): {
    spec: DesignSpec;
    repairs: string[];
};
/** Replace a page's nodes with a design tree (the screen's default state). */
declare function designToNodes(page: Page, tree: DesignTreeNode, newId: (prefix: string) => string): Page;
declare function countDesignNodes(tree: DesignTreeNode): number;

/** Collect actionable buttons on a page (for matching flow connector labels). */
declare function listPageButtons(page: Page): {
    nodeId: string;
    label: string;
}[];
/**
 * Set `fromNodeId` on outgoing connectors from a frame when a button label matches the connector label.
 */
declare function attachConnectorButtonNodes(document: ProjectDocument, pageId: string, frameId: string): string[];

declare const journeySchema: z.ZodObject<{
    pages: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodOptional<z.ZodString>;
        name: z.ZodString;
        blocks: z.ZodArray<z.ZodType<BlockTree, z.ZodTypeDef, BlockTree>, "many">;
    }, "strict", z.ZodTypeAny, {
        name: string;
        blocks: BlockTree[];
        id?: string | undefined;
    }, {
        name: string;
        blocks: BlockTree[];
        id?: string | undefined;
    }>, "many">>;
    links: z.ZodDefault<z.ZodArray<z.ZodObject<{
        button: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        when: z.ZodOptional<z.ZodObject<{
            question: z.ZodString;
            answer: z.ZodString;
        }, "strict", z.ZodTypeAny, {
            question: string;
            answer: string;
        }, {
            question: string;
            answer: string;
        }>>;
        from: z.ZodString;
        to: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        from: string;
        to: string;
        button?: string | undefined;
        when?: {
            question: string;
            answer: string;
        } | undefined;
        label?: string | undefined;
    }, {
        from: string;
        to: string;
        button?: string | undefined;
        when?: {
            question: string;
            answer: string;
        } | undefined;
        label?: string | undefined;
    }>, "many">>;
    removeLinks: z.ZodDefault<z.ZodArray<z.ZodObject<{
        from: z.ZodString;
        to: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        from: string;
        to: string;
    }, {
        from: string;
        to: string;
    }>, "many">>;
    start: z.ZodOptional<z.ZodString>;
    theme: z.ZodOptional<z.ZodEnum<["light", "dark", "modern", "simple", "aurora", "oceanic", "nature", "desert", "sunrise", "retro", "sprint", "noir", "nebula", "future", "matrix"]>>;
    sample: z.ZodOptional<z.ZodObject<Record<"name" | "email" | "phone" | "address" | "town" | "postcode" | "company" | "card", z.ZodOptional<z.ZodString>>, "strict", z.ZodTypeAny, {
        name?: string | undefined;
        email?: string | undefined;
        phone?: string | undefined;
        address?: string | undefined;
        town?: string | undefined;
        postcode?: string | undefined;
        company?: string | undefined;
        card?: string | undefined;
    }, {
        name?: string | undefined;
        email?: string | undefined;
        phone?: string | undefined;
        address?: string | undefined;
        town?: string | undefined;
        postcode?: string | undefined;
        company?: string | undefined;
        card?: string | undefined;
    }>>;
    grid: z.ZodOptional<z.ZodObject<{
        columns: z.ZodNumber;
        gap: z.ZodDefault<z.ZodNumber>;
    }, "strict", z.ZodTypeAny, {
        gap: number;
        columns: number;
    }, {
        columns: number;
        gap?: number | undefined;
    }>>;
}, "strict", z.ZodTypeAny, {
    pages: {
        name: string;
        blocks: BlockTree[];
        id?: string | undefined;
    }[];
    links: {
        from: string;
        to: string;
        button?: string | undefined;
        when?: {
            question: string;
            answer: string;
        } | undefined;
        label?: string | undefined;
    }[];
    removeLinks: {
        from: string;
        to: string;
    }[];
    grid?: {
        gap: number;
        columns: number;
    } | undefined;
    start?: string | undefined;
    sample?: {
        name?: string | undefined;
        email?: string | undefined;
        phone?: string | undefined;
        address?: string | undefined;
        town?: string | undefined;
        postcode?: string | undefined;
        company?: string | undefined;
        card?: string | undefined;
    } | undefined;
    theme?: "light" | "dark" | "modern" | "simple" | "aurora" | "oceanic" | "nature" | "desert" | "sunrise" | "retro" | "sprint" | "noir" | "nebula" | "future" | "matrix" | undefined;
}, {
    grid?: {
        columns: number;
        gap?: number | undefined;
    } | undefined;
    start?: string | undefined;
    sample?: {
        name?: string | undefined;
        email?: string | undefined;
        phone?: string | undefined;
        address?: string | undefined;
        town?: string | undefined;
        postcode?: string | undefined;
        company?: string | undefined;
        card?: string | undefined;
    } | undefined;
    pages?: {
        name: string;
        blocks: BlockTree[];
        id?: string | undefined;
    }[] | undefined;
    links?: {
        from: string;
        to: string;
        button?: string | undefined;
        when?: {
            question: string;
            answer: string;
        } | undefined;
        label?: string | undefined;
    }[] | undefined;
    removeLinks?: {
        from: string;
        to: string;
    }[] | undefined;
    theme?: "light" | "dark" | "modern" | "simple" | "aurora" | "oceanic" | "nature" | "desert" | "sunrise" | "retro" | "sprint" | "noir" | "nebula" | "future" | "matrix" | undefined;
}>;
type JourneyInput = z.input<typeof journeySchema>;
type JourneyOutput = {
    pages: {
        id: string;
        name: string;
        blocks: BlockTree[];
        onJourney: boolean;
    }[];
    links: {
        from: string;
        to: string;
        button?: string;
        label?: string;
        when?: LinkRule;
    }[];
    start?: string;
    theme: string;
    grid: GridSettings;
    sample?: SampleDetails;
};
declare class JourneyError extends Error {
}
/** A page by its id, or by its name in any case. */
declare function findPage(pages: Page[], ref: string): Page | undefined;
/**
 * Pages named here are created, or have their content replaced; every other page is left alone.
 * New links are added to the ones already there.
 */
declare function applyJourney(document: ProjectDocument, input: JourneyInput, newId: (prefix: string) => string): {
    document: ProjectDocument;
    notes: string[];
};
declare function readJourney({ project }: ProjectDocument): JourneyOutput;

/** "Signed in", "signed in?" and "Signed in? " are the same question. */
declare const questionKey: (question: string) => string;
type Question = {
    question: string;
    answers: string[];
};
/** What the person clicking through has said so far, by `questionKey`. */
type Answers = Record<string, string>;
/** Every question the links ask, with the answers to choose from. */
declare function listQuestions(connectors: Pick<Connector, 'when'>[]): Question[];
declare function ruleText({ question, answer }: LinkRule): string;
/** The words shown for a link: its rule when it has one. */
declare function linkText(c: Pick<Connector, 'label' | 'trigger' | 'when'>): string;
declare function answered(answers: Answers, rule: LinkRule | undefined): Answers;
/**
 * Where a click goes when several links leave the same button. Rules are tried in order; the link
 * without one is for everything else. A question nobody has answered yet has to be asked first.
 */
declare function chooseLink<T extends Connector>(links: T[], answers: Answers): {
    link: T;
} | {
    ask: string;
} | null;
declare const SAMPLE_FIELDS: {
    readonly name: "Full name";
    readonly email: "Email";
    readonly phone: "Phone";
    readonly address: "Address";
    readonly town: "Town";
    readonly postcode: "Postcode";
    readonly company: "Company";
    readonly card: "Card number";
};
/** Made up: example.com, Ofcom's drama number and a card number payment companies publish for testing. */
declare const DEFAULT_SAMPLE: Required<SampleDetails>;
declare function sampleOf(project: Pick<DesignerProject, 'sample'>): Required<SampleDetails>;
/** Blocks a person fills in. */
declare const FILLABLE: readonly ["field", "input", "textarea", "select", "combobox", "multiselect", "radio-group", "checkbox", "datepicker", "calendar"];
declare const isFillable: (node: DesignNode | undefined) => node is DesignNode;
/** What a text box fills in with: its own example, or a guess from its words and type. */
declare function exampleText(node: DesignNode, sample: Required<SampleDetails>): string;
/** The blocks to fill in on a page, in reading order. */
declare function fillableNodes(page: Page): string[];

/** Library version bumps when variants or hotspot names change. */
declare const TEMPLATE_LIBRARY_VERSION = 1;
declare const TEMPLATE_CATEGORIES: readonly ["auth", "onboarding", "app", "content", "commerce", "utility"];
type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];
type ScreenTemplateId = 'about' | 'api-keys' | 'blog-list' | 'blog-post' | 'booking-confirm' | 'booking-details' | 'booking-reschedule' | 'booking-search' | 'booking-slot' | 'bottom-sheet' | 'bulk-actions' | 'cart' | 'category-browse' | 'change-credentials' | 'checkout' | 'comments' | 'compose-post' | 'contact' | 'contact-support' | 'cookies-banner' | 'dashboard' | 'delete-account' | 'empty-state' | 'error-404' | 'error-500' | 'features' | 'feed' | 'follow-suggestions' | 'forgot-password' | 'form-create' | 'generic-form' | 'help-article' | 'help-center' | 'invite-teammates' | 'legal-privacy' | 'legal-terms' | 'list' | 'login' | 'logout' | 'maintenance' | 'marketing-home' | 'messages' | 'my-tickets' | 'notifications' | 'offline-state' | 'onboarding' | 'order-confirmation' | 'order-history' | 'payment' | 'payment-failure' | 'permissions-prompt' | 'plan-select' | 'post-detail' | 'pricing' | 'product-catalog' | 'product-detail' | 'profile-setup' | 'pull-refresh-list' | 'record-detail' | 'register' | 'reset-password' | 'returns' | 'search' | 'search-results' | 'settings' | 'settings-billing' | 'settings-security' | 'settings-team' | 'splash' | 'subscription-cancel' | 'tab-shell' | 'ticket-submitted' | 'two-factor' | 'upgrade-paywall' | 'user-profile' | 'verify-email' | 'wishlist' | 'workspace-create';
type FlowTemplateId = 'blog' | 'booking' | 'booking-reschedule' | 'cancel-subscription' | 'checkout' | 'guest-checkout' | 'invite-sign-up' | 'magic-link-sign-in' | 'marketing-site' | 'messages-chat' | 'mobile-shell' | 'order-returns' | 'plan-onboarding' | 'saas-crud' | 'search-detail' | 'settings-account' | 'sign-in' | 'sign-up' | 'social-feed' | 'sso-sign-in' | 'support-ticket' | 'upgrade-paywall' | 'wishlist-shop';
type ScreenTemplateVariantMeta = {
    id: string;
    title: string;
    summary: string;
    /** Button labels that connectors can target. */
    hotspots: readonly string[];
    build: (device: DesignDevice) => DesignTreeNode;
};
type ScreenTemplateMeta = {
    id: ScreenTemplateId;
    category: TemplateCategory;
    title: string;
    description: string;
    variants: readonly ScreenTemplateVariantMeta[];
};
type FlowTemplateMeta = {
    id: FlowTemplateId;
    category: TemplateCategory;
    title: string;
    description: string;
    spec: FlowSpec;
    defaultScreenVariants: Partial<Record<ScreenTemplateId, string>>;
};
type ScreenTemplateListItem = {
    libraryVersion: number;
    id: ScreenTemplateId;
    category: TemplateCategory;
    title: string;
    description: string;
    variants: {
        id: string;
        title: string;
        summary: string;
        hotspots: string[];
    }[];
};
type FlowTemplateListItem = {
    libraryVersion: number;
    id: FlowTemplateId;
    category: TemplateCategory;
    title: string;
    description: string;
    screenCount: number;
    connectionCount: number;
};

declare function h1(text: string): DesignTreeNode;
declare function h2(text: string): DesignTreeNode;
declare function copy(text: string): DesignTreeNode;
declare function field(label: string, placeholder?: string): DesignTreeNode;
declare function btn(label: string, variant?: 'primary' | 'secondary' | 'ghost'): DesignTreeNode;
declare function card(title: string, body: string, variant?: 'outlined' | 'elevated' | 'ghost'): DesignTreeNode;
declare function alert(text: string, variant?: 'info' | 'success' | 'warning' | 'danger'): DesignTreeNode;
declare function badge(label: string, variant?: 'default' | 'success' | 'outline'): DesignTreeNode;
declare function stack(children: DesignTreeNode[], gap?: number, padding?: number): DesignTreeNode;
declare function row(children: DesignTreeNode[], gap?: number, padding?: number): DesignTreeNode;
declare function section(children: DesignTreeNode[], gap?: number, padding?: number): DesignTreeNode;
/** Wider layouts use a row on tablet and desktop when split is requested. */
declare function columnOrSplit(device: DesignDevice, single: DesignTreeNode[], split: [DesignTreeNode[], DesignTreeNode[]]): DesignTreeNode;
declare function primaryActions(labels: string[]): DesignTreeNode;

type A11yIssue = {
    path: string;
    message: string;
};
/** Basic checks: labelled controls, heading present. */
declare function checkDesignTreeA11y(tree: DesignTreeNode): A11yIssue[];

declare function inferScreenTemplateId(screenName: string, purpose: string): ScreenTemplateId | null;
declare function pickVariantId(templateId: ScreenTemplateId, brief: ScreenBrief, outgoingActions: string[], variantId?: string): string;
declare function buildScreenVariantTree(templateId: ScreenTemplateId, variantId: string, device: DesignDevice): DesignTreeNode;
declare function templateDesignStatesForBrief(screenName: string, brief: ScreenBrief, outgoingActions: string[], device: DesignDevice, variantId?: string): Record<string, DesignTreeNode>;
declare function listTemplateScreensForApi(): ScreenTemplateMeta[];

type InsertScreenTemplateOptions = {
    projectId?: string;
    pageId?: string;
    screenTemplateId: ScreenTemplateId;
    variantId?: string;
    device: DesignDevice;
    brief?: Partial<ScreenBrief>;
    screenName?: string;
    newId: (prefix: string) => string;
};
/** Apply a screen template variant to an existing page (default state nodes). */
declare function applyScreenTemplateToPage(document: ProjectDocument, options: InsertScreenTemplateOptions): ProjectDocument;
type InsertFlowTemplateOptions = ApplyFlowSpecOptions & {
    flowTemplateId: FlowTemplateId;
    merge?: boolean;
};
/** Insert a flow without removing existing screens; offset new frames to the right. */
declare function insertFlowTemplate(document: ProjectDocument, options: InsertFlowTemplateOptions): {
    document: ProjectDocument;
    screenFrameIds: Record<string, string>;
};

declare function resolvePageTemplateId(page: Page): ScreenTemplateId | null;
declare function variantsForPage(page: Page): {
    templateId: ScreenTemplateId;
    title: string;
    variants: readonly ScreenTemplateVariantMeta[];
    currentVariantId: string | undefined;
} | null;
/** Swap layout variant; connector button labels are re-matched on the frame. */
declare function swapScreenVariant(document: ProjectDocument, pageId: string, frameId: string, variantId: string, device: DesignDevice, newId: (prefix: string) => string): ProjectDocument;

declare function listScreenTemplates(): ScreenTemplateMeta[];
declare function getScreenTemplate(id: ScreenTemplateId): ScreenTemplateMeta;
declare function listFlowTemplates(): FlowTemplateMeta[];
declare function getFlowTemplate(id: FlowTemplateId): FlowTemplateMeta;
declare const SCREEN_TEMPLATE_IDS: readonly ["about", "api-keys", "blog-list", "blog-post", "booking-confirm", "booking-details", "booking-reschedule", "booking-search", "booking-slot", "bottom-sheet", "bulk-actions", "cart", "category-browse", "change-credentials", "checkout", "comments", "compose-post", "contact", "contact-support", "cookies-banner", "dashboard", "delete-account", "empty-state", "error-404", "error-500", "features", "feed", "follow-suggestions", "forgot-password", "form-create", "generic-form", "help-article", "help-center", "invite-teammates", "legal-privacy", "legal-terms", "list", "login", "logout", "maintenance", "marketing-home", "messages", "my-tickets", "notifications", "offline-state", "onboarding", "order-confirmation", "order-history", "payment", "payment-failure", "permissions-prompt", "plan-select", "post-detail", "pricing", "product-catalog", "product-detail", "profile-setup", "pull-refresh-list", "record-detail", "register", "reset-password", "returns", "search", "search-results", "settings", "settings-billing", "settings-security", "settings-team", "splash", "subscription-cancel", "tab-shell", "ticket-submitted", "two-factor", "upgrade-paywall", "user-profile", "verify-email", "wishlist", "workspace-create"];
declare const FLOW_TEMPLATE_IDS: readonly ["blog", "booking", "booking-reschedule", "cancel-subscription", "checkout", "guest-checkout", "invite-sign-up", "magic-link-sign-in", "marketing-site", "messages-chat", "mobile-shell", "order-returns", "plan-onboarding", "saas-crud", "search-detail", "settings-account", "sign-in", "sign-up", "social-feed", "sso-sign-in", "support-ticket", "upgrade-paywall", "wishlist-shop"];

declare function defaultNewId(prefix: string): string;
declare function createDefaultCommandContext(isValidComponentSlug: (slug: string) => boolean): CommandContext;

export { type A11yIssue, type Annotation, type AnnotationTarget, type Answers, type ApplyFlowSpecOptions, type BlockTree, type BreakpointId, type CommandContext, CommandError, type CommandResult, type Connector, DEFAULT_DEVICE_PRESETS, DEFAULT_GRID, DEFAULT_SAMPLE, DESIGN_COMPONENTS, DESIGN_DEVICES, DESIGN_LAYOUTS, DESIGN_LIMITS, DESIGN_SPEC_SCHEMA_HINT, type DesignComponent, type DesignDevice, type DesignLayout, type DesignNode, type DesignSpec, DesignSpecError, type DesignStateName, type DesignTreeNode, type DesignerProject, type DevicePreset, FILLABLE, FLOW_CARD_GAP_X, FLOW_CARD_GAP_Y, FLOW_CARD_HEIGHT, FLOW_CARD_WIDTH, FLOW_DEVICES, FLOW_LABEL_HEIGHT, FLOW_LIMITS, FLOW_ORIGIN_X, FLOW_ORIGIN_Y, FLOW_PLATFORMS, FLOW_PLATFORM_PRESET, FLOW_SPEC_SCHEMA_HINT, FLOW_TEMPLATE_IDS, FLOW_THUMB_HEIGHT, type FlowConnection, type FlowDevice, type FlowPlatform, type FlowScreen, type FlowSpec, FlowSpecError, type FlowTemplateId, type FlowTemplateListItem, type FlowTemplateMeta, type Fragment, type Frame, type GridSettings, IMAGE_SHAPES, type ImageShape, type ImportScreenshotLink, type ImportScreenshotShot, type InsertFlowTemplateOptions, type InsertScreenTemplateOptions, JourneyError, type JourneyInput, type JourneyOutput, type LayoutMode, type LayoutModel, type LayoutPatch, type LinkRule, MAX_COLUMNS, PAGE_COMPONENTS, PAGE_PADDING, PAGE_THEMES, type Page, type PageTheme, type ProductBrief, type ProjectCommand, type ProjectDocument, type Question, SAMPLE_FIELDS, SCREEN_STATES, SCREEN_TEMPLATE_IDS, type SampleDetails, type ScreenBrief, type ScreenState, type ScreenTemplateId, type ScreenTemplateListItem, type ScreenTemplateMeta, type ScreenTemplateVariantMeta, type ShowOn, type SizingMode, type StyleModel, type StyleTrial, TEMPLATE_CATEGORIES, TEMPLATE_LIBRARY_VERSION, type TemplateCategory, type ThemeId, alert, answered, applyFlowSpec, applyImportScreenshots, applyJourney, applyProjectCommand, applyScreenTemplateToPage, attachConnectorButtonNodes, autoPlaceFrame, badge, blockSchema, btn, buildFragment, buildPage, buildScreenVariantTree, card, checkDesignTreeA11y, chooseLink, columnOrSplit, copy, countDesignNodes, createDefaultCommandContext, createEmptyProjectDocument, defaultNewId, designToNodes, deviceDimensions, devicesForPlatform, evenSpan, exampleText, field, fillableNodes, findPage, flowSpecFromDocument, getDevicePreset, getFlowTemplate, getScreenTemplate, h1, h2, inferScreenTemplateId, insertFlowTemplate, isEmptyFlow, isFillable, journeySchema, layeredFlowLayout, layoutFramesInFlowRow, linkText, listFlowTemplates, listPageButtons, listQuestions, listScreenTemplates, listTemplateScreensForApi, pageToBlocks, parseProjectCommand, pickVariantId, platformForDevices, primaryActions, projectCommandSchema, questionKey, readJourney, repairDesignSpec, repairFlowSpec, resolvePageTemplateId, row, ruleText, sampleOf, screenKeyForPage, section, showOnOf, slugifyScreenId, stack, swapScreenVariant, templateDesignStatesForBrief, toOptions, toTable, variantsForPage, visibilityFor };
