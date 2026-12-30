import { useEffect, useId, useState } from 'react';
import { listPageButtons } from '@bareframe/designer-core';
import { useDesigner } from '../store';
import { nextRule, RuleFields } from './RuleFields';

/** The selected page's place on the journey: its name, where it leads, and what leads to it. */
export function JourneyPanel({ onOpenPage }: { onOpenPage: (pageId: string) => void }) {
	const { state, dispatch } = useDesigner();
	const { project, ui } = state;
	const frame = project.frames.find((f) => f.id === ui.selectedFrameId && !f.ghost);
	const [name, setName] = useState(frame?.name ?? '');
	const nameId = useId();
	const linkId = useId();
	useEffect(() => setName(frame?.name ?? ''), [frame?.id, frame?.name]);

	if (!frame) {
		return (
			<div className="inspector">
				<div className="inspector__head">
					<h2>Journey</h2>
				</div>
				<p className="inspector__hint">
					Drag pages onto the canvas, then press + on a page to choose what comes next. Select a page to edit its links.
				</p>
			</div>
		);
	}

	const nameOf = (id: string) => project.frames.find((f) => f.id === id)?.name ?? 'Unknown page';
	const outgoing = project.connectors.filter((c) => c.fromFrameId === frame.id);
	const incoming = project.connectors.filter((c) => c.toFrameId === frame.id);
	const linked = new Set(outgoing.map((c) => c.toFrameId));
	const canLink = project.frames.filter((f) => !f.ghost && f.id !== frame.id && !linked.has(f.id));
	const page = project.pages.find((p) => p.id === frame.pageId);
	const buttons = page ? listPageButtons(page) : [];
	const saveName = () => {
		const next = name.trim();
		if (next && next !== frame.name) dispatch({ type: 'renameFrame', frameId: frame.id, name: next });
		else setName(frame.name);
	};

	return (
		<div className="inspector" data-testid="journey-panel">
			<div className="inspector__row">
				<label htmlFor={nameId}>Page name</label>
				<input
					id={nameId}
					value={name}
					maxLength={60}
					onChange={(e) => setName(e.target.value)}
					onBlur={saveName}
					onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
				/>
			</div>
			<button type="button" className="btn btn-primary btn-sm" data-testid="edit-page" onClick={() => onOpenPage(frame.pageId)}>
				Edit this page
			</button>

			<section className="inspector__section">
				<h3>Leads to</h3>
				{outgoing.map((c) => (
					<div key={c.id} className="journey-link">
						<input
							aria-label={`What takes people to ${nameOf(c.toFrameId)}`}
							value={c.label ?? ''}
							placeholder="Continue"
							maxLength={60}
							onChange={(e) => dispatch({ type: 'setConnectorLabel', connectorId: c.id, label: e.target.value })}
						/>
						{buttons.length ? (
							<select
								aria-label={`Button that leads to ${nameOf(c.toFrameId)}`}
								data-testid="link-button"
								value={buttons.some((b) => b.nodeId === c.fromNodeId) ? c.fromNodeId : ''}
								onChange={(e) =>
									dispatch({
										type: 'setConnectorButton',
										connectorId: c.id,
										nodeId: e.target.value || null,
										label: buttons.find((b) => b.nodeId === e.target.value)?.label,
									})
								}
							>
								<option value="">Not tied to a button</option>
								{buttons.map((b) => (
									<option key={b.nodeId} value={b.nodeId}>
										Pressing “{b.label}”
									</option>
								))}
							</select>
						) : null}
						{c.when ? <RuleFields link={c} to={nameOf(c.toFrameId)} /> : null}
						<div className="journey-link__to">
							<button type="button" className="btn-link" onClick={() => dispatch({ type: 'selectFrame', frameId: c.toFrameId })}>
								{nameOf(c.toFrameId)}
							</button>
							{c.when ? null : (
								<button
									type="button"
									className="btn btn-ghost btn-sm journey-link__rule"
									aria-label={`Add a rule for ${nameOf(c.toFrameId)}`}
									onClick={() => dispatch({ type: 'setConnectorRule', connectorId: c.id, when: nextRule(outgoing.filter((o) => o !== c)) })}
								>
									Only if…
								</button>
							)}
							<button
								type="button"
								className="btn btn-ghost btn-sm"
								aria-label={`Remove the link to ${nameOf(c.toFrameId)}`}
								onClick={() => dispatch({ type: 'deleteConnector', connectorId: c.id })}
							>
								Remove
							</button>
						</div>
					</div>
				))}
				<div className="inspector__row">
					<label htmlFor={linkId}>Add a link to</label>
					<select
						id={linkId}
						value=""
						disabled={canLink.length === 0}
						data-testid="add-link"
						onChange={(e) =>
							dispatch({ type: 'addConnector', fromFrameId: frame.id, toFrameId: e.target.value, label: 'Continue' })
						}
					>
						<option value="">{canLink.length ? 'Choose a page' : 'No other pages to link'}</option>
						{canLink.map((f) => (
							<option key={f.id} value={f.id}>
								{f.name}
							</option>
						))}
					</select>
				</div>
			</section>

			{incoming.length ? (
				<section className="inspector__section">
					<h3>Reached from</h3>
					<ul className="journey-from">
						{incoming.map((c) => (
							<li key={c.id}>
								<button type="button" className="btn-link" onClick={() => dispatch({ type: 'selectFrame', frameId: c.fromFrameId })}>
									{nameOf(c.fromFrameId)}
								</button>
							</li>
						))}
					</ul>
				</section>
			) : null}

			<div className="inspector__actions">
				<button
					type="button"
					className="btn btn-secondary btn-sm"
					data-testid="remove-from-journey"
					onClick={() => dispatch({ type: 'deleteFrame', frameId: frame.id })}
				>
					Remove from journey
				</button>
			</div>
		</div>
	);
}
