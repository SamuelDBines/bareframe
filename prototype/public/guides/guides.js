// Counts visits on the hosted site only, without cookies, the same way the app does.
if (location.hostname === 'bareframe.org') {
	const script = document.createElement('script');
	script.src = 'https://t.bishop-co-tech.co.uk/s.js';
	script.dataset.key = 'pk_ea8a8a62b17932876a91d82c';
	document.head.append(script);
}
