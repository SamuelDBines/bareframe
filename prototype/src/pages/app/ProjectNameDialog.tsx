import { useEffect, useRef, useState } from 'react';
import { friendlyError } from '../../app/apiError';
import { PROJECT_NAME_MAX } from '../../designer/flowmap/ProjectName';

type Props = {
	title: string;
	action: string;
	busyAction: string;
	initialName?: string;
	failed: string;
	onSave: (name: string) => Promise<void>;
	onClose: () => void;
	testId: string;
};

/** Asks for a project's name, when making one or renaming it. Every project has to have one. */
export function ProjectNameDialog({ title, action, busyAction, initialName = '', failed, onSave, onClose, testId }: Props) {
	const [name, setName] = useState(initialName);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const opener = document.activeElement as HTMLElement | null;
		input.current?.select();
		input.current?.focus();
		return () => opener?.focus();
	}, []);

	async function save(e: React.FormEvent) {
		e.preventDefault();
		if (!name.trim()) {
			setError('Give the project a name.');
			input.current?.focus();
			return;
		}
		setBusy(true);
		setError(null);
		try {
			await onSave(name.trim());
		} catch (err) {
			setError(friendlyError(err, failed));
			setBusy(false);
		}
	}

	return (
		<div className="bx-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
			<form
				className="bx-dialog new-project"
				data-testid={testId}
				role="dialog"
				aria-modal="true"
				aria-labelledby="project-name-title"
				noValidate
				onSubmit={(e) => void save(e)}
				onKeyDown={(e) => e.key === 'Escape' && !busy && onClose()}
			>
				<div className="bx-dialog__head">
					<h2 id="project-name-title">{title}</h2>
				</div>
				<label className="field">
					<span>Project name</span>
					<input
						ref={input}
						value={name}
						maxLength={PROJECT_NAME_MAX}
						required
						aria-invalid={error ? true : undefined}
						aria-describedby={error ? 'project-name-error' : undefined}
						data-testid="project-name"
						onChange={(e) => {
							setName(e.target.value);
							setError(null);
						}}
					/>
				</label>
				{error ? (
					<p className="new-project__error" id="project-name-error" role="alert">
						{error}
					</p>
				) : null}
				<div className="bx-dialog__actions">
					<button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>
						Cancel
					</button>
					<button type="submit" className="btn btn-primary" disabled={busy} data-testid="save-project-name">
						{busy ? busyAction : action}
					</button>
				</div>
			</form>
		</div>
	);
}
