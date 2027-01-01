import { useEffect, useState } from 'react';
import type { DesignDevice } from '@bareframe/designer-core';
import { friendlyError } from '../../app/apiError';
import { useAuth } from '../../auth/AuthContext';
import { useAppCanvasChrome } from '../AppCanvasChrome';
import { DeviceViewportSwitcher } from '../components/DeviceViewportSwitcher';
import { SignInForDialog } from '../../components/SignInForDialog';
import { useDesigner } from '../store';
import type { SaveState } from '../types';
import { IconPlay, IconRedo, IconShare, IconUndo } from './FlowMapIcons';
import { ProjectName } from './ProjectName';
import { ThemePicker } from './ThemePicker';
import { copyShareLink } from './shareLink';

export type WorkspaceView = 'design' | 'journey';

type Props = {
	view: WorkspaceView;
	onViewChange: (view: WorkspaceView) => void;
	device: DesignDevice;
	onDeviceChange: (device: DesignDevice) => void;
	onPlay: () => void;
	readOnly?: boolean;
	/** Opens the AI check; absent when AI isn't connected. */
	onCheck?: () => void;
	checkOpen?: boolean;
};

const WARNINGS: SaveState[] = ['failed', 'conflict', 'browser-failed'];

const SAVE_TEXT = {
	saved: 'Saved',
	saving: 'Saving…',
	failed: 'Not saved. We’ll try again with your next change.',
	conflict: 'Changed in another tab. Reload to carry on.',
	'load-failed': '',
	'in-browser': 'Saved in this browser',
	'browser-failed': 'Not saved. This browser’s storage is full or blocked, so closing the page loses your work.',
} as const;

export function FlowMapToolbar({ view, onViewChange, device, onDeviceChange, onPlay, readOnly, onCheck, checkOpen }: Props) {
	const { state, dispatch } = useDesigner();
	const chrome = useAppCanvasChrome();
	const { status } = useAuth();
	const canShare = !readOnly && status === 'authenticated' && chrome.showShare && Boolean(chrome.projectId);
	const [askSignIn, setAskSignIn] = useState<'share' | 'check' | null>(null);
	const [toast, setToast] = useState<string | null>(null);
	const placed = state.project.frames.filter((f) => !f.ghost).length;
	const save = state.ui.save;

	useEffect(() => {
		if (!toast) return;
		const t = window.setTimeout(() => setToast(null), 3200);
		return () => window.clearTimeout(t);
	}, [toast]);

	async function share() {
		if (!chrome.projectId) return;
		try {
			setToast(await copyShareLink(chrome.projectId));
		} catch (e) {
			setToast(friendlyError(e, 'We couldn’t create a share link. Please try again.'));
		}
	}

	return (
		<div className="flow-map-toolbar">
			<div className="flow-map-toolbar__left">
				<div className="flow-map-toolbar__title">
					{readOnly ? <strong>{state.project.name}</strong> : <ProjectName />}
					{!readOnly && save && SAVE_TEXT[save] ? (
						<span role="status" data-testid="save-state" className={WARNINGS.includes(save) ? 'is-warning' : undefined}>
							{SAVE_TEXT[save]}
						</span>
					) : readOnly ? (
						<span>
							{placed} page{placed === 1 ? '' : 's'}
						</span>
					) : null}
				</div>
				{readOnly ? null : (
					<div className="flow-seg" role="group" aria-label="View">
						{(['design', 'journey'] as const).map((v) => (
							<button
								key={v}
								type="button"
								aria-pressed={view === v}
								data-testid={`view-${v}`}
								onClick={() => onViewChange(v)}
							>
								{v === 'design' ? 'Design' : 'Journey'}
							</button>
						))}
					</div>
				)}
			</div>
			<DeviceViewportSwitcher value={device} onChange={onDeviceChange} className="device-viewport-switch--canvas" />
			<div className="flow-map-toolbar__actions">
				{toast ? (
					<span className="canvas-app-toast" role="status">
						{toast}
					</span>
				) : null}
				{readOnly ? null : (
					<>
						<ThemePicker />
						<button
							type="button"
							className="btn btn-ghost btn-sm btn-icon"
							aria-label="Undo"
							title="Undo"
							disabled={state.historyIndex <= 0}
							onClick={() => dispatch({ type: 'undo' })}
						>
							<IconUndo />
						</button>
						<button
							type="button"
							className="btn btn-ghost btn-sm btn-icon"
							aria-label="Redo"
							title="Redo"
							disabled={state.historyIndex >= state.history.length - 1}
							onClick={() => dispatch({ type: 'redo' })}
						>
							<IconRedo />
						</button>
					</>
				)}
				{onCheck || chrome.draft ? (
					<button type="button" className="btn btn-secondary btn-sm" aria-pressed={chrome.draft ? undefined : checkOpen} data-testid="open-check" onClick={onCheck ?? (() => setAskSignIn('check'))}>
						AI check
					</button>
				) : null}
				{canShare || chrome.draft ? (
					<button
						type="button"
						className="btn btn-secondary btn-sm btn-icon"
						aria-label="Share project"
						title={chrome.draft ? 'Share this project' : 'Copy a share link'}
						onClick={() => (chrome.draft ? setAskSignIn('share') : void share())}
					>
						<IconShare />
					</button>
				) : null}
				<button
					type="button"
					className="btn btn-primary btn-sm flow-toolbar-prototype"
					data-testid="flow-mode-prototype"
					title={placed ? 'Click through the journey' : 'Add a page to the journey first'}
					onClick={onPlay}
					disabled={placed === 0}
				>
					<IconPlay size={16} />
					<span>Prototype</span>
				</button>
			</div>
			{askSignIn ? (
				<SignInForDialog
					title={askSignIn === 'share' ? 'Sign in to share this' : 'Sign in to check this'}
					next={`/app/project/${chrome.projectId}`}
					onClose={() => setAskSignIn(null)}
				>
					{askSignIn === 'share'
						? 'A share link opens from your account, and this project is only in this browser. Sign in and it moves over, just as it is.'
						: 'The AI check reads your project from your account, and this one is only in this browser. Sign in and it moves over, just as it is.'}
				</SignInForDialog>
			) : null}
		</div>
	);
}
