import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Listener = (event: Event) => void;

async function visit(hostname: string, path: string) {
	vi.resetModules();
	const scripts: { src?: string }[] = [];
	const listeners: Record<string, Listener> = {};
	const reload = vi.fn();
	const location = { hostname, hash: `#${path}`, reload };
	vi.stubGlobal('window', { location, addEventListener: (type: string, fn: Listener) => (listeners[type] = fn) });
	vi.stubGlobal('document', { createElement: () => ({ dataset: {} }), head: { appendChild: (s: object) => scripts.push(s) } });
	const { loadTelemetry } = await import('./initTelemetry');
	loadTelemetry(path);
	return { scripts, listeners, location, reload, loadTelemetry };
}

describe('loadTelemetry', () => {
	beforeEach(() => vi.stubEnv('VITE_TELEMETRY', '1'));
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.unstubAllGlobals();
	});

	it('loads the snippet once on the hosted site', async () => {
		const { scripts, loadTelemetry } = await visit('bareframe.org', '/');
		loadTelemetry('/examples');
		expect(scripts).toHaveLength(1);
		expect(scripts[0]!.src).toBe('https://t.bishop-co-tech.co.uk/s.js');
	});

	it.each(['localhost', 'someone.github.io', 'bareframe.example.com', 'notbareframe.org'])('sends nothing from %s', async (host) => {
		expect((await visit(host, '/')).scripts).toHaveLength(0);
	});

	it('sends nothing when the build leaves it off', async () => {
		vi.stubEnv('VITE_TELEMETRY', '');
		expect((await visit('bareframe.org', '/')).scripts).toHaveLength(0);
	});

	it('stays out of the admin panel', async () => {
		expect((await visit('bareframe.org', '/admin')).scripts).toHaveLength(0);
	});

	it('waits until the visitor leaves a shared link', async () => {
		const { scripts, loadTelemetry } = await visit('bareframe.org', '/share/private-token');
		expect(scripts).toHaveLength(0);
		loadTelemetry('/');
		expect(scripts).toHaveLength(1);
	});

	it('keeps a shared link opened in the same tab from the snippet', async () => {
		const { listeners, location, reload } = await visit('bareframe.org', '/');
		const stopImmediatePropagation = vi.fn();
		location.hash = '#/examples';
		listeners.hashchange!({ stopImmediatePropagation } as unknown as Event);
		expect(reload).not.toHaveBeenCalled();
		location.hash = '#/share/private-token';
		listeners.popstate!({ stopImmediatePropagation } as unknown as Event);
		expect(stopImmediatePropagation).toHaveBeenCalledOnce();
		expect(reload).toHaveBeenCalledOnce();
	});
});
