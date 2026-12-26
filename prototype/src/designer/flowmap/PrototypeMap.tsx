import { useEffect, useMemo, useRef, useState } from 'react';
import { linkText } from '@bareframe/designer-core';
import { PageView } from '../pages/PageView';
import type { PrototypeViewportKind } from '../prototypeDeviceViewport';
import type { Connector, DesignerProject, Frame, Page } from '../types';
import { boundsForFlowMapFrames, displayFrames, FLOW_CARD_SIZES, FLOW_LABEL_BOX_HEIGHT, routeConnectors } from './flowMapLayout';
import { mapThumbSizeForDevice, viewportToDesignDevice } from './designViewport';

type Props = {
	project: DesignerProject;
	frames: Frame[];
	viewportKind: PrototypeViewportKind;
	projectId?: string;
	currentId?: string;
	/** Pages seen and links followed to get here. */
	visited: Set<string>;
	taken: Set<string>;
	pageFor: (page: Page) => Page;
	onPick: (frameId: string) => void;
};

/** Below this the pages can't be told apart, so the map scrolls instead. */
const SMALLEST = 0.3;
/** Room around the pages for links that run over or under them. */
const MARGIN = 90;

/** The whole journey, zoomed out: every path, the one taken so far, and where you are. */
export function PrototypeMap({ project, frames, viewportKind, projectId, currentId, visited, taken, pageFor, onPick }: Props) {
	const device = viewportToDesignDevice(viewportKind);
	const size = FLOW_CARD_SIZES[device];
	const thumb = mapThumbSizeForDevice(device);
	const shown = useMemo(() => displayFrames(frames, size), [frames, size]);
	const routed = useMemo(() => routeConnectors(shown, project.connectors, size), [shown, project.connectors, size]);
	const byId = useMemo(() => new Map<string, Connector>(project.connectors.map((c) => [c.id, c])), [project.connectors]);
	const pages = boundsForFlowMapFrames(shown, size)!;
	const bounds = { x: pages.x - MARGIN, y: pages.y - MARGIN, w: pages.w + MARGIN * 2, h: pages.h + MARGIN * 2 };

	const box = useRef<HTMLDivElement>(null);
	const here = useRef<HTMLButtonElement>(null);
	const [scale, setScale] = useState(SMALLEST);
	useEffect(() => {
		const el = box.current!;
		const fit = () => setScale(Math.max(SMALLEST, Math.min(0.8, el.clientWidth / bounds.w, el.clientHeight / bounds.h)));
		fit();
		const ro = new ResizeObserver(fit);
		ro.observe(el);
		return () => ro.disconnect();
	}, [bounds.w, bounds.h]);
	useEffect(() => {
		here.current?.scrollIntoView({ block: 'center', inline: 'center' });
	}, [scale]);
	useEffect(() => here.current?.focus({ preventScroll: true }), []);

	return (
		<div className="proto-map" ref={box} data-testid="proto-map" role="region" aria-label="Every path through this journey">
			<div className="proto-map__world" style={{ width: bounds.w * scale, height: bounds.h * scale }}>
				<div style={{ position: 'absolute', transformOrigin: '0 0', transform: `scale(${scale}) translate(${-bounds.x}px, ${-bounds.y}px)` }}>
					<svg className="proto-map__links" aria-hidden width="1" height="1">
						<defs>
							{['', '-taken'].map((k) => (
								<marker key={k} id={`proto-arrow${k}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
									<path d="M 0 0 L 10 5 L 0 10 z" className={`proto-map__arrow${k}`} />
								</marker>
							))}
						</defs>
						{/* The path taken is drawn last, over the rest. */}
						{[...routed]
							.sort((a, b) => Number(taken.has(a.id)) - Number(taken.has(b.id)))
							.map((r) => (
								<g key={r.id} className={taken.has(r.id) ? 'is-taken' : undefined} data-link={r.id}>
									<path d={r.d} markerEnd={`url(#proto-arrow${taken.has(r.id) ? '-taken' : ''})`} />
									<g transform={`translate(${r.label.x - r.label.w / 2}, ${r.label.y - FLOW_LABEL_BOX_HEIGHT / 2})`}>
										<rect width={r.label.w} height={FLOW_LABEL_BOX_HEIGHT} rx={FLOW_LABEL_BOX_HEIGHT / 2} />
										<text x={r.label.w / 2} y={FLOW_LABEL_BOX_HEIGHT / 2 + 5}>
											{r.label.text}
										</text>
										<title>{linkText(byId.get(r.id)!)}</title>
									</g>
								</g>
							))}
					</svg>
					{shown.map((frame) => {
						const page = project.pages.find((p) => p.id === frame.pageId)!;
						const current = frame.id === currentId;
						return (
							<div
								key={frame.id}
								className={`proto-map__page${current ? ' is-current' : visited.has(frame.id) ? ' is-visited' : ''}`}
								style={{ left: frame.x, top: frame.y, width: size.w }}
							>
								<div className="proto-map__thumb" style={{ height: size.thumbH }} aria-hidden>
									<div style={{ width: thumb.width, transform: `scale(${thumb.scale})`, transformOrigin: '0 0' }}>
										<PageView
											page={pageFor(page)}
											width={thumb.width}
											minHeight={thumb.height}
											themeId={frame.themeId ?? project.defaultThemeId}
											customTokens={project.customTokenOverrides}
											projectId={projectId}
											still
										/>
									</div>
								</div>
								<strong>{frame.name}</strong>
								{current ? <em>You are here</em> : null}
								<button
									ref={current ? here : undefined}
									type="button"
									aria-current={current ? 'step' : undefined}
									aria-label={current ? `${frame.name}, you are here` : `Go to ${frame.name}`}
									onClick={() => onPick(frame.id)}
								/>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}
