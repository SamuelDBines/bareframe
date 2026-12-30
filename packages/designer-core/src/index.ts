export * from './types.js';
export * from './devicePresets.js';
export * from './placement.js';
export * from './commands.js';
export * from './flowLayout.js';
export * from './flowSpec.js';
export * from './designSpec.js';
export * from './connectorLinks.js';
export * from './pageBlocks.js';
export * from './journey.js';
export * from './prototype.js';
export * from './templateLibrary/index.js';

export function defaultNewId(prefix: string): string {
	return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createDefaultCommandContext(
	isValidComponentSlug: (slug: string) => boolean,
): import('./commands.js').CommandContext {
	return {
		isValidComponentSlug,
		newId: defaultNewId,
	};
}
