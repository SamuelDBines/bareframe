export type ProjectUpdateEvent =
	| { type: 'project_updated'; projectId: string; version: number }
	/** Someone's own AI saved a check of the pages. */
	| { type: 'check_saved'; projectId: string };

type Listener = (event: ProjectUpdateEvent) => void;

const listeners = new Map<string, Set<Listener>>();

export function subscribeProject(projectId: string, listener: Listener): () => void {
	let set = listeners.get(projectId);
	if (!set) {
		set = new Set();
		listeners.set(projectId, set);
	}
	set.add(listener);
	return () => {
		set!.delete(listener);
		if (set!.size === 0) listeners.delete(projectId);
	};
}

export function publishProjectUpdate(projectId: string, version: number) {
	publish({ type: 'project_updated', projectId, version });
}

export function publishCheckSaved(projectId: string) {
	publish({ type: 'check_saved', projectId });
}

function publish(event: ProjectUpdateEvent) {
	for (const listener of listeners.get(event.projectId) ?? []) listener(event);
}

export function resetProjectEventBusForTests() {
	listeners.clear();
}
