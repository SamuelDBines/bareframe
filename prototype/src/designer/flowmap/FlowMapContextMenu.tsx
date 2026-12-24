import { createPortal } from 'react-dom';
import { useEffect, useId, useRef } from 'react';
import { useDesigner } from '../store';
import type { Frame } from '../types';

export type ContextMenuState =
	| { kind: 'frame'; frame: Frame; x: number; y: number }
	| null;

type Props = {
	menu: ContextMenuState;
	onClose: () => void;
	readOnly?: boolean;
	onRename: (frameId: string, currentName: string) => void;
	onOpen: (pageId: string) => void;
};

export function FlowMapContextMenu({
	menu,
	onClose,
	readOnly,
	onRename,
	onOpen,
}: Props) {
	const { state, dispatch } = useDesigner();
	const menuRef = useRef<HTMLDivElement>(null);
	const titleId = useId();

	useEffect(() => {
		if (!menu) return;
		const onDoc = (e: MouseEvent) => {
			if (menuRef.current?.contains(e.target as Node)) return;
			onClose();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') onClose();
		};
		document.addEventListener('mousedown', onDoc);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('mousedown', onDoc);
			document.removeEventListener('keydown', onKey);
		};
	}, [menu, onClose]);

	if (!menu) return null;

	const items =
		(() => {
					const frame = menu.frame;
					if (frame.readOnly || readOnly) return [];
					const isStart = state.project.prototypeEntryFrameId === frame.id;
					const inferredStart =
						!state.project.prototypeEntryFrameId &&
						!state.project.connectors.some((c) => c.toFrameId === frame.id);
					return [
						{
							label: 'Edit page',
							action: () => {
								onOpen(frame.pageId);
								onClose();
							},
						},
						{
							label: 'Rename',
							action: () => {
								onRename(frame.id, frame.name);
								onClose();
							},
						},
						{
							label: 'Duplicate',
							action: () => {
								dispatch({ type: 'duplicateFrame', frameId: frame.id });
								onClose();
							},
						},
						{
							label: isStart || inferredStart ? 'Starts here' : 'Start here',
							disabled: isStart,
							hint: isStart || inferredStart ? 'Prototype opens here' : undefined,
							action: () => {
								dispatch({ type: 'setPrototypeEntryFrame', frameId: frame.id });
								onClose();
							},
						},
						{
							label: 'Remove from journey',
							destructive: true,
							action: () => {
								dispatch({ type: 'deleteFrame', frameId: frame.id });
								onClose();
							},
						},
					];
			  })();

	if (!items.length) return null;

	const clamp = (v: number, max: number) => Math.max(8, Math.min(v, max));
	const w = typeof window !== 'undefined' ? window.innerWidth : 800;
	const h = typeof window !== 'undefined' ? window.innerHeight : 600;
	const left = clamp(menu.x, w - 220);
	const top = clamp(menu.y, h - items.length * 40 - 24);

	return createPortal(
		<div
			ref={menuRef}
			className="flow-context-menu"
			role="menu"
			aria-labelledby={titleId}
			style={{ left, top }}
			onContextMenu={(e) => e.preventDefault()}
		>
			<p id={titleId} className="flow-context-menu__sr">
				Page actions
			</p>
			{items.map((item) => (
				<button
					key={item.label}
					type="button"
					role="menuitem"
					className={`flow-context-menu__item${'destructive' in item && item.destructive ? ' flow-context-menu__item--danger' : ''}`}
					disabled={'disabled' in item && item.disabled}
					title={'hint' in item ? item.hint : undefined}
					onClick={() => item.action()}
				>
					{item.label}
				</button>
			))}
		</div>,
		document.body,
	);
}
