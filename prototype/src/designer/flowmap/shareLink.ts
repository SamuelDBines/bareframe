import { createProjectShare } from '../../app/reviewApi';

export async function copyShareLink(projectId: string): Promise<string> {
	const { publicUrl } = await createProjectShare(projectId);
	try {
		await navigator.clipboard.writeText(publicUrl);
		return 'Share link copied';
	} catch {
		return `Share link: ${publicUrl}`;
	}
}
