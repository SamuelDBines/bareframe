import { Navigate, useParams } from 'react-router-dom';
import { DesignerWorkspace } from '../../designer/DesignerWorkspace';

export function AppProjectPage() {
	const { projectId } = useParams<{ projectId: string }>();
	return (
		<DesignerWorkspace
			key={projectId}
			projectId={projectId}
			compactChrome
			appChrome={{ projectId, showShare: Boolean(projectId) }}
			review={{ projectId }}
		/>
	);
}

/** Old project sub-pages (website import, extension) lead back to the project. */
export function ProjectRedirect() {
	const { projectId } = useParams<{ projectId: string }>();
	return <Navigate to={`/app/project/${projectId}`} replace />;
}
