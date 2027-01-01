import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { createDraft } from '../../designer/drafts';
import { createProject } from '../../designer/projectApi';
import { ProjectNameDialog } from './ProjectNameDialog';

/** Name it and start designing. */
export function NewProjectDialog({ onClose }: { onClose: () => void }) {
	const navigate = useNavigate();
	const { status } = useAuth();
	return (
		<ProjectNameDialog
			title="New project"
			action="Create project"
			busyAction="Creating…"
			failed="We couldn’t create that project. Please try again."
			testId="new-project-dialog"
			onClose={onClose}
			onSave={async (name) => {
				const id = status === 'authenticated' ? (await createProject(name)).id : createDraft(name);
				navigate(`/app/project/${id}`);
			}}
		/>
	);
}
