import { useNavigate } from 'react-router-dom';
import { createProject } from '../../designer/projectApi';
import { ProjectNameDialog } from './ProjectNameDialog';

/** Name it and start designing. */
export function NewProjectDialog({ onClose }: { onClose: () => void }) {
	const navigate = useNavigate();
	return (
		<ProjectNameDialog
			title="New project"
			action="Create project"
			busyAction="Creating…"
			failed="We couldn’t create that project. Please try again."
			testId="new-project-dialog"
			onClose={onClose}
			onSave={async (name) => {
				const project = await createProject(name);
				navigate(`/app/project/${project.id}`);
			}}
		/>
	);
}
