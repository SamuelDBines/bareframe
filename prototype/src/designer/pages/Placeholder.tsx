import type { ImageShape } from '@bareframe/designer-core';

/** Stands in for a picture until there is one, in the page's own colours. */
export function Placeholder({ shape = 'wide', alt }: { shape?: ImageShape; alt?: string }) {
	return (
		<div className="page-view__image" data-shape={shape} role="img" aria-label={alt || (shape === 'video' ? 'Video' : 'Picture')}>
			<svg viewBox="0 0 48 48" aria-hidden="true">
				{shape === 'video' ? (
					<>
						<circle cx="24" cy="24" r="21" />
						<path d="M20 16.5v15l12-7.5z" />
					</>
				) : (
					<>
						<rect x="4" y="8" width="40" height="32" rx="4" />
						<circle cx="16" cy="19" r="4" />
						<path d="m6 36 11-10 8 7 8-9 10 10" />
					</>
				)}
			</svg>
		</div>
	);
}
