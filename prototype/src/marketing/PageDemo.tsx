import { useEffect, useRef, useState } from 'react';
import type { DesignDevice } from '@bareframe/designer-core';
import { DeviceViewportSwitcher } from '../designer/components/DeviceViewportSwitcher';
import { buildFragment, type BlockTree } from '../designer/pages/blocks';
import { PageView } from '../designer/pages/PageView';
import { PROTOTYPE_VIEWPORT_PRESETS } from '../designer/prototypeDeviceViewport';
import type { Page } from '../designer/types';

const button = (children: string, variant = 'primary'): BlockTree => ({ kind: 'component', slug: 'button', props: { variant, children }, layout: { widthMode: 'hug' } });
const card = (title: string, children: string): BlockTree => ({ kind: 'component', slug: 'card', props: { variant: 'outlined', title, children } });

const TREE: BlockTree = {
	kind: 'stack',
	name: 'Page',
	layout: { gap: 24, padding: [24, 32, 40, 32] },
	children: [
		{
			kind: 'row',
			name: 'Header',
			layout: { justify: 'space-between' },
			children: [
				{ kind: 'text', tag: 'h3', text: 'Trailhead' },
				button('Sign in', 'secondary'),
			],
		},
		{ kind: 'text', tag: 'h2', text: 'Find a walk near you' },
		{ kind: 'text', tag: 'p', text: 'Pick a distance and we’ll suggest a route for this weekend.' },
		{
			kind: 'row',
			name: 'Search',
			layout: { align: 'end' },
			children: [
				{ kind: 'component', slug: 'field', props: { label: 'Starting from', hint: 'Town or postcode' } },
				{ kind: 'component', slug: 'field', props: { label: 'Distance', hint: 'In kilometres' } },
			],
		},
		button('Show walks'),
		{
			kind: 'row',
			name: 'Walks',
			layout: { align: 'stretch' },
			children: [
				card('Ridge loop', '9 km, steep in places, café at the end.'),
				card('River path', '6 km, flat, fine with a pushchair.'),
				card('Old railway', '12 km, there and back, good for bikes.'),
			],
		},
	],
};

function demoPage(): Page {
	const { rootId, nodes } = buildFragment(TREE);
	return { id: 'home-demo', name: 'Trailhead', routePath: '/', rootNodeId: rootId, nodes, handEdited: true };
}

const DEMO_HEIGHT: Record<DesignDevice, number> = { desktop: 640, tablet: 760, phone: 780 };

/** The real page renderer from the app: one page, three sizes. */
export function PageDemo() {
	const [device, setDevice] = useState<DesignDevice>('desktop');
	const [page] = useState(demoPage);
	const [stage, setStage] = useState(0);
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const ro = new ResizeObserver(() => setStage(el.clientWidth));
		ro.observe(el);
		setStage(el.clientWidth);
		return () => ro.disconnect();
	}, []);

	// A narrower desktop than the app's, so the text stays readable in the page.
	const width = device === 'desktop' ? 1120 : PROTOTYPE_VIEWPORT_PRESETS[device].width;
	const zoom = stage ? Math.min(1, (stage - 32) / width) : 1;
	return (
		<div className="page-demo" data-testid="page-demo">
			<div className="page-demo__bar">
				<span>One page, three sizes</span>
				<DeviceViewportSwitcher value={device} onChange={setDevice} className="device-viewport-switch--canvas" aria-label="Page size" />
			</div>
			<div className="page-demo__stage" ref={ref}>
				<div className="page-demo__sheet" style={{ width, zoom }}>
					<PageView page={page} width={width} minHeight={DEMO_HEIGHT[device]} themeId="light" still />
				</div>
			</div>
		</div>
	);
}
