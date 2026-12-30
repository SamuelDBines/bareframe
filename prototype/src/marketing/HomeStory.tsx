import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { DesignDevice } from '@bareframe/designer-core';
import { DeviceViewportSwitcher } from '../designer/components/DeviceViewportSwitcher';
import { TRAILHEAD } from '../designer/demoProjects/trailhead';
import { PageView } from '../designer/pages/PageView';

/**
 * The homepage's story, told by scrolling: one page at three sizes, then the journey it belongs to,
 * then where people leave. The stage stays put while the page scrolls past; nothing takes over the
 * scroll itself. A flick can cover the whole story in a moment, so after one the steps play in turn
 * and the story grows to stay on screen until the last has been seen.
 */

const STEPS = [
	{ device: 'desktop', title: 'One page, three sizes' },
	{ device: 'tablet', title: 'One page, three sizes' },
	{ device: 'phone', title: 'One page, three sizes' },
	{ device: 'phone', title: 'One journey' },
	{ device: 'phone', title: 'See where people leave' },
] as const satisfies readonly { device: DesignDevice; title: string }[];

const JOURNEY = 3;
const CHECK = 4;

/** After a flick: how long each step shows for, how long the last one is held, and the most the story grows. */
const STEP_MS = 400;
const HOLD_MS = 1000;
const MAX_EXTRA_SCREENS = 6;

/** Page sizes on the stage. The desktop is narrower than the app's so its text stays readable. */
const SIZE: Record<DesignDevice, { w: number; h: number }> = {
	desktop: { w: 1120, h: 600 },
	tablet: { w: 768, h: 640 },
	phone: { w: 390, h: 780 },
};
const CARD = { w: 390, h: 600 };
const GAP = { x: 220, y: 230 };

/** Where each page sits: along the top, then back along the bottom, with the dead end under the start. */
const SPOTS: Record<string, [col: number, row: number]> = {
	'Find a walk': [0, 0],
	'Pick a walk': [1, 0],
	'Ridge loop': [2, 0],
	'Sign up': [2, 1],
	Booked: [1, 1],
	'No walks found': [0, 1],
};

const at = (name: string) => {
	const [col, row] = SPOTS[name]!;
	return { x: col * (CARD.w + GAP.x), y: row * (CARD.h + GAP.y) };
};

function arrow(from: string, to: string) {
	const a = at(from);
	const b = at(to);
	const midX = a.x + CARD.w / 2;
	const midY = a.y + CARD.h / 2;
	// Leave room for the arrowhead, and for the name above a page.
	if (a.y !== b.y) return `M${midX} ${a.y + CARD.h + 16}V${b.y - 110}`;
	return b.x > a.x ? `M${a.x + CARD.w + 16} ${midY}H${b.x - 30}` : `M${a.x - 16} ${midY}H${b.x + CARD.w + 30}`;
}

const WORLD = { w: 3 * CARD.w + 2 * GAP.x, h: 2 * CARD.h + GAP.y };
/** The way through for someone new: skipping sign-up would cross the other arrows. */
const ARROWS = TRAILHEAD.links.filter((l) => !(l.from === 'Ridge loop' && l.to === 'Booked'));
/** Findings worth pointing at on the map, in the order the panel lists them. */
const LEAVE = TRAILHEAD.findings.filter((f) => f.category === 'drop_off_estimate');

function useStage() {
	const story = useRef<HTMLDivElement>(null);
	const stage = useRef<HTMLDivElement>(null);
	const [step, setStep] = useState(0);
	const seen = useRef(false);
	const play = useRef({ shown: 0, shownAt: -Infinity, target: 0, last: -Infinity, flicked: false, movedAt: 0, stillFrames: 0 });
	const extra = useRef(0);
	const [size, setSize] = useState({ w: 0, h: 0 });
	const [headerHeight, setHeaderHeight] = useState(64);

	useEffect(() => {
		const header = document.querySelector<HTMLElement>('.app-header');
		const measure = () => {
			if (header) setHeaderHeight(header.offsetHeight);
			if (stage.current) setSize({ w: stage.current.clientWidth, h: stage.current.clientHeight });
		};
		measure();
		const ro = new ResizeObserver(measure);
		if (stage.current) ro.observe(stage.current);
		if (header) ro.observe(header);
		return () => ro.disconnect();
	}, []);

	useEffect(() => {
		// Kept between runs: showing a step can change the stage's size, which runs this again.
		const now = play.current;
		let timer = 0;
		let frame = 0;

		const show = (next: number) => {
			now.shown = next;
			now.shownAt = performance.now();
			setStep(next);
			follow();
		};
		/** After a flick, moves on one step at a time, giving each its moment. */
		const follow = () => {
			window.clearTimeout(timer);
			const left = (ms: number) => Math.max(0, now.shownAt + ms - performance.now());
			if (now.shown === STEPS.length - 1) timer = window.setTimeout(() => (seen.current = true), left(HOLD_MS));
			else if (now.shown < now.target) timer = window.setTimeout(() => show(now.shown + 1), left(STEP_MS));
		};
		const moved = () => {
			now.movedAt = performance.now();
			now.stillFrames = 0;
		};
		/** A flick goes on scrolling after the finger lifts, so it lasts until the page is still. Frames are
		    counted too: a page that stutters has not stopped. */
		const waitForStill = () => {
			now.stillFrames += 1;
			if (now.stillFrames > 12 && performance.now() - now.movedAt > 250) now.flicked = false;
			frame = now.flicked ? requestAnimationFrame(waitForStill) : 0;
		};
		const read = () => {
			const el = story.current;
			if (!el) return;
			let { travelled, distance } = progress(el);
			moved();

			const forward = travelled > now.last;
			if (now.flicked && forward && !seen.current && now.last < distance && travelled > 0) {
				const more = travelled + window.innerHeight * 0.65 - distance;
				if (more > 0) {
					extra.current = Math.min(extra.current + more, window.innerHeight * MAX_EXTRA_SCREENS);
					el.style.setProperty('--story-extra', `${extra.current}px`);
					({ travelled, distance } = progress(el));
				}
			}
			now.last = travelled;
			now.target = Math.min(STEPS.length - 1, Math.max(0, Math.floor((travelled / distance) * STEPS.length)));
			if (now.target === now.shown || (now.flicked && forward && now.target > now.shown)) follow();
			else show(now.target);
		};
		const flick = () => {
			now.flicked = true;
			moved();
			if (!frame) frame = requestAnimationFrame(waitForStill);
		};
		const direct = () => {
			now.flicked = false;
		};
		read();
		if (now.flicked) frame = requestAnimationFrame(waitForStill);
		window.addEventListener('scroll', read, { passive: true });
		window.addEventListener('resize', read);
		window.addEventListener('wheel', flick, { passive: true });
		window.addEventListener('touchmove', flick, { passive: true });
		window.addEventListener('keydown', direct);
		window.addEventListener('mousedown', direct);
		return () => {
			window.clearTimeout(timer);
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', read);
			window.removeEventListener('resize', read);
			window.removeEventListener('wheel', flick);
			window.removeEventListener('touchmove', flick);
			window.removeEventListener('keydown', direct);
			window.removeEventListener('mousedown', direct);
		};
		// A new stage or header size moves the steps, so read again.
	}, [size.h, headerHeight]);

	/** Scrolling is what moves the story, so a click on a size scrolls to that part of it. */
	const goTo = (next: number) => {
		const el = story.current;
		if (!el || next === step) return;
		const { travelled, distance } = progress(el);
		window.scrollBy({ top: ((next + 0.4) / STEPS.length) * distance - travelled, behavior: 'instant' });
	};

	// The first fit happens in place; only later moves are animated.
	const [ready, setReady] = useState(false);
	useEffect(() => {
		if (!size.w) return;
		const id = requestAnimationFrame(() => setReady(true));
		return () => cancelAnimationFrame(id);
	}, [size.w]);

	return { story, stage, step, size, headerHeight, ready, goTo };
}

function progress(story: HTMLElement) {
	const sticky = story.firstElementChild as HTMLElement;
	const top = parseFloat(getComputedStyle(sticky).top) || 0;
	return { travelled: top - story.getBoundingClientRect().top, distance: Math.max(1, story.offsetHeight - sticky.offsetHeight) };
}

export function HomeStory() {
	const { story, stage, step, size, headerHeight, ready, goTo } = useStage();
	const { device, title } = STEPS[step]!;
	const journey = step >= JOURNEY;
	const checking = step >= CHECK;

	const page = SIZE[device];
	const focus = journey ? { x: 0, y: -60, w: WORLD.w, h: WORLD.h + 60 } : { x: 0, y: 0, ...page };
	// The notes take the right side, or the bottom half on a phone.
	const narrow = size.w < 720;
	const room = {
		w: size.w - (checking && !narrow ? 340 : 0),
		h: size.h - (checking && narrow ? size.h * 0.52 : 0),
	};
	const pad = narrow ? 14 : 28;
	const zoom = size.w ? Math.min(1, (room.w - 2 * pad) / focus.w, (room.h - 2 * pad) / focus.h) : 1;
	const camera = {
		x: (room.w - focus.w * zoom) / 2 - focus.x * zoom,
		y: (room.h - focus.h * zoom) / 2 - focus.y * zoom,
	};

	return (
		<div className="story" ref={story} style={{ '--story-top': `${headerHeight}px`, '--story-steps': STEPS.length } as CSSProperties}>
			<div className="page-demo story__stage" data-testid="page-demo" data-step={step}>
				<div className="page-demo__bar">
					<span>{title}</span>
					{journey ? (
						<span className="story__hint">{checking ? 'A rough guide from the AI check' : 'Every page, and how people get between them'}</span>
					) : (
						<DeviceViewportSwitcher
							value={device}
							onChange={(kind) => goTo(STEPS.findIndex((s) => s.device === kind))}
							className="device-viewport-switch--canvas"
							aria-label="Page size"
						/>
					)}
				</div>
				<div className="story__view" ref={stage}>
					<div
						className="story__world"
						data-ready={ready}
						style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${zoom})`, '--story-zoom': zoom } as CSSProperties}
					>
						<svg className="story__links" width={WORLD.w} height={WORLD.h} data-shown={journey} aria-hidden>
							<defs>
								<marker id="story-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
									<path d="M0 0L10 5L0 10z" />
								</marker>
							</defs>
							{ARROWS.map((l) => (
								<path key={l.to} d={arrow(l.from, l.to)} markerEnd="url(#story-arrow)" data-leaves={checking && LEAVE.some((f) => nameOf(f.pageId) === l.to)} />
							))}
						</svg>
						{TRAILHEAD.pages.map((p, i) => {
							const first = i === 0;
							const spot = at(p.name);
							const card = first && !journey ? page : CARD;
							const problem = checking ? LEAVE.findIndex((f) => f.pageId === p.id) : -1;
							return (
								<div
									key={p.id}
									className="story__page"
									data-shown={first || journey}
									data-problem={problem >= 0 || undefined}
									data-testid="story-page"
									style={{ left: spot.x, top: spot.y, width: card.w, height: card.h, transitionDelay: first ? undefined : `${journey ? i * 70 : 0}ms` }}
								>
									<div className="story__name" data-shown={journey}>
										{p.name}
									</div>
									<div className="story__sheet">
										<PageView page={p} width={first ? page.w : CARD.w} minHeight={card.h} themeId="light" still />
									</div>
									{first && journey && !checking ? <span className="story__tag">You are here</span> : null}
									{problem >= 0 ? <span className="story__tag story__tag--leave">People leave here</span> : null}
								</div>
							);
						})}
					</div>
					<aside className="story__notes" aria-label="Where people leave" data-shown={checking} inert={!checking}>
						<ul className="check-list">
							{TRAILHEAD.findings.map((f) => (
								<li key={f.id} className="check-item">
									<span className="story__where">{nameOf(f.pageId)}</span>
									<strong>{f.title}</strong>
									<p>{f.explanation}</p>
								</li>
							))}
						</ul>
					</aside>
				</div>
			</div>
		</div>
	);
}

function nameOf(pageId?: string) {
	return TRAILHEAD.pages.find((p) => p.id === pageId)?.name;
}
