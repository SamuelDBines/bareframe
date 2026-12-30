import { useEffect, useRef, useState } from 'react';
import { useDesigner } from '../store';
import { IconPencil } from './FlowMapIcons';

export const PROJECT_NAME_MAX = 80;

/** The project's name, renamed by typing over it. */
export function ProjectName() {
	const { state, dispatch } = useDesigner();
	const { name } = state.project;
	const [draft, setDraft] = useState(name);
	const input = useRef<HTMLInputElement>(null);
	const cancelled = useRef(false);
	useEffect(() => setDraft(name), [name]);

	const save = () => {
		const next = draft.trim();
		if (cancelled.current || !next) setDraft(name);
		else if (next !== name) dispatch({ type: 'renameProject', name: next });
		cancelled.current = false;
	};

	return (
		<span className="project-name">
			{/* The hidden copy makes the box as wide as its words. */}
			<span className="project-name__size" aria-hidden>
				{draft || 'Project name'}
			</span>
			<input
				ref={input}
				value={draft}
				maxLength={PROJECT_NAME_MAX}
				placeholder="Project name"
				aria-label="Project name"
				title="Rename this project"
				data-testid="rename-project"
				onChange={(e) => setDraft(e.target.value)}
				onFocus={(e) => e.target.select()}
				onBlur={save}
				onKeyDown={(e) => {
					if (e.key !== 'Enter' && e.key !== 'Escape') return;
					cancelled.current = e.key === 'Escape';
					e.currentTarget.blur();
				}}
			/>
			<IconPencil size={14} className="project-name__icon" onClick={() => input.current?.focus()} />
		</span>
	);
}
