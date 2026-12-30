/** The one site that is counted. Local runs, forks and self-hosted copies send nothing. */
const HOSTED_SITE = 'bareframe.org';

/** The link is the only key to a shared project, and the snippet sends the address of each page. */
const isPrivate = (path: string) => /^\/share\//.test(path);

const hashPath = () => window.location.hash.replace(/^#/, '');

let loaded = false;

/** Loads the page-visit snippet on the hosted site, once the visitor is on a page that may be counted. */
export function loadTelemetry(path: string): void {
	if (import.meta.env.VITE_TELEMETRY !== '1' || window.location.hostname !== HOSTED_SITE) return;
	if (loaded || isPrivate(path)) return;
	loaded = true;

	// The snippet can't be stopped once it runs. If a shared link is opened in this tab later,
	// keep the change from it and start the page again without it.
	const guard = (event: Event) => {
		if (!isPrivate(hashPath())) return;
		event.stopImmediatePropagation();
		window.location.reload();
	};
	window.addEventListener('popstate', guard);
	window.addEventListener('hashchange', guard);

	const script = document.createElement('script');
	script.src = 'https://t.bishop-co-tech.co.uk/s.js';
	script.dataset.key = 'pk_ea8a8a62b17932876a91d82c';
	script.defer = true;
	document.head.appendChild(script);
}
