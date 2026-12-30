import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { friendlyError } from '../../app/apiError';
import { useAppCanvasChrome } from '../AppCanvasChrome';
import { DeviceViewportSwitcher } from '../components/DeviceViewportSwitcher';
import { PageView } from '../pages/PageView';
import {
	PROTOTYPE_DEVICE_CHROME,
	type PrototypeViewportKind,
	PROTOTYPE_VIEWPORT_PRESETS,
	prototypeStageScale,
	prototypeViewportKindForFrame,
} from '../prototypeDeviceViewport';
import { useDesigner } from '../store';
import type { Connector, Frame } from '../types';
import { copyShareLink } from './shareLink';
import {
	answered,
	chooseLink,
	DEFAULT_SAMPLE,
	listQuestions,
	questionKey,
	ruleText,
	SAMPLE_FIELDS,
	sampleOf,
	type Answers,
	type DesignSpec,
	type SampleDetails,
} from '@bareframe/designer-core';
import { usePrototypeFields } from '../pages/prototypeFields';
import { PrototypeMap } from './PrototypeMap';
import { resolveMapPreviewPage } from './resolveMapPreviewPage';
import { viewportToDesignDevice } from './designViewport';

/** Entry screen: explicit override, else first screen nothing links to (falls back to left-most). */
function entryFrame(frames: Frame[], connectors: Connector[], explicitEntryFrameId?: string | null) {
	if (explicitEntryFrameId && frames.some((f) => f.id === explicitEntryFrameId)) {
		return frames.find((f) => f.id === explicitEntryFrameId)!;
	}
	const targets = new Set(connectors.map((c) => c.toFrameId));
	const sorted = [...frames].sort((a, b) => a.x - b.x || a.y - b.y);
	return sorted.find((f) => !targets.has(f.id)) ?? sorted[0];
}

/**
 * Full-screen click-through. Hotspots come from the connectors leaving the
 * current screen; number keys follow them, Backspace goes back, Esc exits.
 * A button with rules on its links asks which one applies, and remembers the answer.
 */
type PlayerProps = {
	onExit: () => void;
	viewportKind?: PrototypeViewportKind;
	onViewportKindChange?: (kind: PrototypeViewportKind) => void;
	previewDesigns?: Map<string, DesignSpec>;
	/** Someone else's project, or an example: changed details last for this visit only. */
	readOnly?: boolean;
};

/** One move: the page left, and the link followed (none for a jump on the map). */
type Step = { from: string; link?: string };

function Choices({ question, answers, value, onPick }: { question: string; answers: string[]; value?: string; onPick: (answer: string) => void }) {
	return (
		<div className="proto-question" role="group" aria-label={question}>
			<span>{question}</span>
			{answers.map((a) => (
				<button key={a} type="button" className="proto__btn" aria-pressed={value?.toLowerCase() === a.toLowerCase()} onClick={() => onPick(a)}>
					{a}
				</button>
			))}
		</div>
	);
}

export function PrototypePlayer({ onExit, viewportKind: controlledViewport, onViewportKindChange, previewDesigns, readOnly }: PlayerProps) {
	const { state, dispatch } = useDesigner();
	const chrome = useAppCanvasChrome();
	const { project } = state;
	const frames = useMemo(
		() => project.frames.filter((f) => !f.ghost && project.pages.some((p) => p.id === f.pageId)),
		[project.frames, project.pages],
	);
	const start = useMemo(
		() => entryFrame(frames, project.connectors, project.prototypeEntryFrameId),
		[frames, project.connectors, project.prototypeEntryFrameId],
	);
	const [currentId, setCurrentId] = useState<string | null>(start?.id ?? null);
	const [trail, setTrail] = useState<Step[]>([]);
	/** What has been said to the questions links ask, such as "Signed in?". */
	const [answers, setAnswers] = useState<Answers>({});
	/** A question to answer before the click can go anywhere, and the links it decides between. */
	const [asking, setAsking] = useState<{ question: string; links: Connector[] } | null>(null);
	const [view, setView] = useState<'page' | 'map'>('page');
	const [editingSample, setEditingSample] = useState(false);
	const [sample, setSample] = useState<SampleDetails>(project.sample ?? {});
	/** Goes up on restart, so every control starts afresh. */
	const [visit, setVisit] = useState(0);
	const [toast, setToast] = useState<string | null>(null);
	const [localViewport, setLocalViewport] = useState<PrototypeViewportKind>('phone');
	const viewportKind = controlledViewport ?? localViewport;
	const setViewportKind = onViewportKindChange ?? setLocalViewport;
	const [stageScale, setStageScale] = useState(1);
	const [flowBlockHeight, setFlowBlockHeight] = useState(0);
	const closeRef = useRef<HTMLButtonElement>(null);
	const stageRef = useRef<HTMLDivElement>(null);
	const flowRef = useRef<HTMLDivElement>(null);

	const frame = frames.find((f) => f.id === currentId) ?? start;
	const page = frame ? project.pages.find((p) => p.id === frame.pageId) : null;
	const themeId = frame?.themeId ?? project.defaultThemeId;
	const outgoing = useMemo(
		() => project.connectors.filter((c) => c.fromFrameId === frame?.id && frames.some((f) => f.id === c.toFrameId)),
		[project.connectors, frame?.id, frames],
	);
	const questions = useMemo(() => listQuestions(project.connectors), [project.connectors]);
	const answersTo = (question: string) => questions.find((q) => questionKey(q.question) === questionKey(question))?.answers ?? [];
	const nameOf = (id: string) => frames.find((f) => f.id === id)?.name ?? 'Next';
	const nodeLinkTargets = useMemo(() => {
		const m = new Map<string, string>();
		for (const c of outgoing) {
			if (c.fromNodeId) m.set(c.fromNodeId, c.toFrameId);
		}
		return m;
	}, [outgoing]);

	const chromeStyle = PROTOTYPE_DEVICE_CHROME[viewportKind];
	const screen = PROTOTYPE_VIEWPORT_PRESETS[viewportKind];
	const outerW = screen.width + chromeStyle.padding * 2;
	const outerH = screen.height + chromeStyle.padding * 2;
	const screenRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		screenRef.current?.scrollTo({ top: 0 });
	}, [currentId, viewportKind]);

	useEffect(() => {
		if (controlledViewport != null || !frame) return;
		setLocalViewport(prototypeViewportKindForFrame(frame));
	}, [frame?.id, controlledViewport]);

	const previewPage = useMemo(() => {
		if (!page || !frame) return null;
		const device = viewportToDesignDevice(viewportKind);
		const outgoingLabels = outgoing.map((c) => c.label ?? 'Next');
		return resolveMapPreviewPage(
			page,
			device,
			previewDesigns ?? new Map(),
			project.productBrief?.description ?? project.name,
			outgoingLabels,
		);
	}, [page, frame, viewportKind, previewDesigns, project.productBrief?.description, project.name, outgoing]);

	const drawn = previewPage ?? page ?? null;
	const { fields, hasFields, canFill, fillAll, reset: resetFields } = usePrototypeFields(drawn, useMemo(() => sampleOf({ sample }), [sample]));

	const move = (to: string, link?: string) => {
		setAsking(null);
		setView('page');
		if (!frame || to === frame.id) return;
		setTrail((t) => [...t, { from: frame.id, link }]);
		setCurrentId(to);
	};
	/** Follow whichever of these links fits, asking first when nobody has said. */
	const follow = (links: Connector[], known: Answers) => {
		const next = chooseLink(links, known);
		if (!next) return;
		if ('ask' in next) setAsking({ question: next.ask, links });
		else move(next.link.toFrameId, next.link.id);
	};
	/** Picking a path from the list answers its question too. */
	const take = (c: Connector) => {
		setAnswers((a) => answered(a, c.when));
		move(c.toFrameId, c.id);
	};
	const answer = (value: string) => {
		if (!asking) return;
		const known = answered(answers, { question: asking.question, answer: value });
		setAnswers(known);
		const fits = chooseLink(asking.links, known);
		// An answer no path was drawn for leaves you where you are.
		if (fits && 'ask' in fits && questionKey(fits.ask) === questionKey(asking.question)) {
			setAsking(null);
			setToast(`Nothing is linked for “${ruleText({ question: asking.question, answer: value })}” yet`);
		} else follow(asking.links, known);
	};
	const back = () => {
		if (asking) return setAsking(null);
		const prev = trail[trail.length - 1];
		if (!prev) return;
		setTrail((t) => t.slice(0, -1));
		// Going back over a choice lets it be made again.
		const rule = project.connectors.find((c) => c.id === prev.link)?.when;
		if (rule) setAnswers(({ [questionKey(rule.question)]: _, ...rest }) => rest);
		setCurrentId(prev.from);
	};
	const restart = () => {
		setTrail([]);
		setAnswers({});
		setAsking(null);
		setView('page');
		resetFields();
		setVisit((n) => n + 1);
		setCurrentId(start?.id ?? null);
	};
	const changeSample = (key: keyof SampleDetails, value: string) => {
		const next = { ...sample, [key]: value };
		setSample(next);
		if (!readOnly) dispatch({ type: 'setSample', sample: next });
	};
	const askRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (asking) askRef.current?.querySelector('button')?.focus();
	}, [asking]);

	useEffect(() => {
		const prev = document.activeElement as HTMLElement | null;
		closeRef.current?.focus();
		document.body.style.overflow = 'hidden';
		stageRef.current?.scrollTo({ top: 0, left: 0 });
		return () => {
			document.body.style.overflow = '';
			prev?.focus();
		};
	}, []);

	useEffect(() => {
		const stage = stageRef.current;
		if (!stage) return;
		const fit = () => {
			const flowH = flowRef.current?.offsetHeight ?? 0;
			setFlowBlockHeight(flowH);
			const stageRect = stage.getBoundingClientRect();
			const marginX = stageRect.width < 520 ? 16 : 48;
			const marginY = stageRect.height < 640 ? 20 : 32;
			const flowGap = 16;
			// Scale device chrome only; connector hotspots stay full size (transform on the whole stack
			// left an oversized layout box that stole clicks below the mock).
			const stageHForDevice = Math.max(120, stageRect.height - flowH - flowGap);
			const nextScale = prototypeStageScale(
				outerW,
				outerH,
				stageRect.width,
				stageHForDevice,
				marginX,
				marginY,
			);
			setStageScale(nextScale);
			stage.scrollTo({ top: 0, left: 0 });
		};
		fit();
		const ro = new ResizeObserver(fit);
		ro.observe(stage);
		if (flowRef.current) ro.observe(flowRef.current);
		window.addEventListener('resize', fit);
		return () => {
			ro.disconnect();
			window.removeEventListener('resize', fit);
		};
	}, [outerW, outerH, outgoing.length, view]);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			// Typing in the page itself is just typing.
			const inField = (e.target as HTMLElement | null)?.closest('input, textarea, [role="combobox"], [role="listbox"], [role="slider"], [role="tablist"], [role="radiogroup"], [role="spinbutton"]');
			if (inField && e.key !== 'Escape') return;
			if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
			if (e.key === 'Escape') {
				if (asking) setAsking(null);
				else if (editingSample) setEditingSample(false);
				else if (view === 'map') setView('page');
				else onExit();
			} else if (e.key === 'm' || e.key === 'M') setView((v) => (v === 'map' ? 'page' : 'map'));
			else if (view === 'map') return;
			else if (e.key === 'Backspace' || e.key === 'ArrowLeft') back();
			else if (/^[1-9]$/.test(e.key)) {
				const i = Number(e.key) - 1;
				if (asking) {
					const a = answersTo(asking.question)[i];
					if (a) answer(a);
				} else if (outgoing[i]) take(outgoing[i]);
			} else if ((e.key === 'f' || e.key === 'F') && canFill) fillAll();
			else return;
			e.preventDefault();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	useEffect(() => {
		if (!toast) return;
		const t = window.setTimeout(() => setToast(null), 3200);
		return () => window.clearTimeout(t);
	}, [toast]);

	const step = trail.length + 1;
	const setAnswer = (question: string, value: string) =>
		setAnswers((a) => {
			const key = questionKey(question);
			const { [key]: before, ...rest } = a;
			// Pressing the chosen answer again forgets it, so the page asks.
			return before?.toLowerCase() === value.toLowerCase() ? rest : { ...rest, [key]: value };
		});

	const scaledDeviceW = outerW * stageScale;
	const scaledDeviceH = outerH * stageScale;

	return createPortal(
		<div className="proto" role="dialog" aria-modal="true" aria-label="Prototype preview" data-testid="prototype-player">
			<header className="proto__bar">
				<div className="proto__title">
					<strong>{project.name}</strong>
					<span>
						{frame?.name ?? 'No screens'} · step {step}
					</span>
				</div>
				<div className="proto__bar-center">
					<DeviceViewportSwitcher value={viewportKind} onChange={setViewportKind} className="device-viewport-switch--proto" />
				</div>
				<div className="proto__actions">
					{toast ? (
						<span className="proto__toast" role="status">
							{toast}
						</span>
					) : null}
					<button type="button" className="proto__btn" onClick={back} disabled={trail.length === 0 && !asking} aria-label="Back">
						<span aria-hidden>←</span>
						<span className="proto__btn-label"> Back</span>
					</button>
					<button type="button" className="proto__btn" onClick={restart}>
						Restart
					</button>
					{frames.length > 1 ? (
						<button type="button" className="proto__btn" data-testid="proto-map-toggle" onClick={() => setView(view === 'map' ? 'page' : 'map')}>
							<span className="proto__btn-label">{view === 'map' ? 'Back to the page' : 'See every path'}</span>
							<span className="proto__btn-short">{view === 'map' ? 'Page' : 'Map'}</span>
						</button>
					) : null}
					{chrome.projectId && chrome.showShare ? (
						<button
							type="button"
							className="proto__btn proto__btn--primary"
							onClick={() =>
								void copyShareLink(chrome.projectId!)
									.then(setToast)
									.catch((e) => setToast(friendlyError(e, 'We couldn’t create a share link.')))
							}
						>
							<span className="proto__btn-label">Copy share link</span>
							<span className="proto__btn-short">Share</span>
						</button>
					) : null}
					<button ref={closeRef} type="button" className="proto__btn" onClick={onExit} aria-label="Close prototype">
						<span aria-hidden>✕</span>
						<span className="proto__btn-label"> Close</span>
					</button>
				</div>
			</header>

			{view === 'map' && frame ? (
				<>
					<PrototypeMap
						project={project}
						frames={frames}
						viewportKind={viewportKind}
						projectId={chrome.projectId}
						currentId={frame.id}
						visited={new Set(trail.map((t) => t.from))}
						taken={new Set(trail.flatMap((t) => t.link ?? []))}
						pageFor={(p) => (p.id === page?.id && previewPage ? previewPage : p)}
						onPick={(id) => move(id)}
					/>
					{questions.length ? <div className="proto-map__questions">
							{questions.map((q) => (
								<Choices key={q.question} question={q.question} answers={q.answers} value={answers[questionKey(q.question)]} onPick={(a) => setAnswer(q.question, a)} />
							))}
						</div> : null}
				</>
			) : null}
			<div className="proto__stage" ref={stageRef} hidden={view === 'map'}>
				{frame && page ? (
					<div
						className="proto__stage-slot"
						style={{
							width: scaledDeviceW,
							height: scaledDeviceH + flowBlockHeight + 16,
							maxWidth: '100%',
							// The list under a small device keeps a readable width of its own.
							minWidth: 'min(420px, 100%)',
						}}
					>
						<div
							className="proto__device-stack"
							data-viewport={viewportKind}
							data-stage-scale={Math.round(stageScale * 1000) / 1000}
						>
						<div
							className="proto__device-scale"
							style={{ width: scaledDeviceW, height: scaledDeviceH, borderRadius: chromeStyle.radius * stageScale }}
						>
						<div
							className={`proto__device proto__device--${viewportKind}`}
							style={{
								width: outerW,
								height: outerH,
								padding: chromeStyle.padding,
								borderRadius: chromeStyle.radius,
								transform: `scale(${stageScale})`,
								transformOrigin: 'top center',
							}}
						>
							<div
								className="proto__screen"
								ref={screenRef}
								tabIndex={0}
								role="region"
								aria-label={frame.name}
								data-testid="proto-screen"
								// Buttons keep their clicks to themselves, so this looks on the way down.
								onClickCapture={(e) => {
									const pressed = (e.target as HTMLElement).closest('.page-node--button:not([data-proto-hotspot]) button');
									if (pressed) setToast(`“${pressed.textContent}” isn’t linked to a page yet`);
								}}
								style={{ width: screen.width, height: screen.height, borderRadius: chromeStyle.screenRadius }}
							>
								<PageView
									key={`${frame.id}-${visit}`}
									page={previewPage ?? page}
									width={screen.width}
									minHeight={screen.height}
									themeId={themeId}
									customTokens={project.customTokenOverrides}
									projectId={chrome.projectId}
									links={nodeLinkTargets}
									onFollow={(nodeId) => follow(outgoing.filter((c) => c.fromNodeId === nodeId), answers)}
									fields={fields}
								/>
							</div>
							{asking ? (
								<div className="proto-ask" role="dialog" aria-label={asking.question} data-testid="proto-ask" ref={askRef} onClick={(e) => e.target === e.currentTarget && setAsking(null)}>
									<div style={{ transform: `scale(${Math.min(Math.max(1, 1 / stageScale), (screen.width - 24) / 300)})` }}>
										<strong>{asking.question}</strong>
										<div>
											{answersTo(asking.question).map((a, i) => (
												<button key={a} type="button" className="proto__btn proto__btn--primary" onClick={() => answer(a)}>
													{a} <kbd aria-hidden>{i + 1}</kbd>
												</button>
											))}
										</div>
									</div>
								</div>
							) : null}
						</div>
						</div>

						<div className="proto__flow" ref={flowRef}>
							{hasFields ? (
								<div className="proto-tools">
									<button type="button" className="proto__btn" data-testid="proto-fill" disabled={!canFill} onClick={fillAll}>
										{canFill ? 'Fill in this page' : 'All filled in'}
									</button>
									<button type="button" className="proto__btn" aria-expanded={editingSample} onClick={() => setEditingSample(!editingSample)}>
										Example details
									</button>
								</div>
							) : null}
							{outgoing.map((c, i) => (
								<button
									key={c.id}
									type="button"
									className="proto-hotspot"
									onClick={() => take(c)}
									aria-label={`${c.label ?? 'Next'}${c.when ? `, ${ruleText(c.when)}` : ''}: go to ${nameOf(c.toFrameId)} (key ${i + 1})`}
								>
									<kbd>{i + 1}</kbd>
									<span>
										{c.label ?? 'Next'}
										{c.when ? <small>{ruleText(c.when)}</small> : null}
									</span>
									<em>→ {nameOf(c.toFrameId)}</em>
								</button>
							))}
							{outgoing.length === 0 ? (
								<div className="proto-end">
									<strong>End of this path</strong>
									<button type="button" className="proto__btn" onClick={restart}>
										Start again
									</button>
								</div>
							) : null}
						</div>
					</div>
					</div>
				) : (
					<p className="proto__empty">Add pages to the journey to click through it.</p>
				)}
			</div>
			{editingSample ? (
				<form className="proto-sample" role="dialog" aria-label="Example details" data-testid="proto-sample" onSubmit={(e) => (e.preventDefault(), setEditingSample(false))}>
					<h2>Example details</h2>
					<p>{readOnly ? 'What empty fields fill in with while you look around.' : 'What empty fields fill in with, for you and anyone you share this with. Use made-up details.'}</p>
					<div>
						{(Object.keys(SAMPLE_FIELDS) as (keyof SampleDetails)[]).map((key, i) => (
							<label key={key}>
								{SAMPLE_FIELDS[key]}
								<input autoFocus={i === 0} autoComplete="off" value={sample[key] ?? ''} maxLength={120} placeholder={DEFAULT_SAMPLE[key]} onChange={(e) => changeSample(key, e.target.value)} />
							</label>
						))}
					</div>
					<button type="submit" className="proto__btn proto__btn--primary">
						Done
					</button>
				</form>
			) : null}
			<p className="proto__hint" aria-hidden>
				<span className="proto__hint-keys">
					{view === 'map' ? 'Pick a page to go there · M or Esc to zoom back in' : `Click anything, or press a number${hasFields ? ' · F fills in the page' : ''} · M shows every path · ← back · Esc to exit`}
				</span>
				<span className="proto__hint-touch">{view === 'map' ? 'Tap a page to go there' : 'Tap anything on the page'}</span>
			</p>
		</div>,
		document.body,
	);
}
