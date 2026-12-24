import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { friendlyError } from '../../app/apiError';
import { createProject } from '../../designer/projectApi';

/** Name it and start designing. */
export function NewProjectDialog({ onClose }: { onClose: () => void }) {
	const navigate = useNavigate();
	const [name, setName] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const opener = document.activeElement as HTMLElement | null;
		input.current?.focus();
		return () => opener?.focus();
	}, []);

	async function create(e: React.FormEvent) {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			const project = await createProject(name.trim() || 'Untitled project');
			navigate(`/app/project/${project.id}`);
		} catch (err) {
			setError(friendlyError(err, 'We couldn’t create that project. Please try again.'));
			setBusy(false);
		}
	}

	return (
		<div className="bx-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
			<form
				className="bx-dialog new-project"
				data-testid="new-project-dialog"
				role="dialog"
				aria-modal="true"
				aria-labelledby="new-project-title"
				onSubmit={(e) => void create(e)}
				onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}
			>
				<div className="bx-dialog__head">
					<h2 id="new-project-title">New project</h2>
				</div>
				<label className="field">
					<span>Project name</span>
					<input
						ref={input}
						value={name}
						maxLength={80}
						placeholder="Untitled project"
						data-testid="project-name"
						onChange={(e) => setName(e.target.value)}
					/>
				</label>
				{error ? (
					<p className="new-project__error" role="alert">
						{error}
					</p>
				) : null}
				<div className="bx-dialog__actions">
					<button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>
						Cancel
					</button>
					<button type="submit" className="btn btn-primary" disabled={busy} data-testid="create-project">
						{busy ? 'Creating…' : 'Create project'}
					</button>
				</div>
			</form>
		</div>
	);
}
