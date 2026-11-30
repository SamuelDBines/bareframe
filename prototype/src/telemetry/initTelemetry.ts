export function initTelemetryScript(): void {
	if (import.meta.env.VITE_TELEMETRY !== '1') return;
	const script = document.createElement('script');
	script.src = 'https://t.bishop-co-tech.co.uk/s.js';
	script.dataset.key = 'pk_ea8a8a62b17932876a91d82c';
	script.defer = true;
	document.head.appendChild(script);
}