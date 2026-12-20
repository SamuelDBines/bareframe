import type { ComponentType } from 'react';
import { IconDesktop, IconPhone, IconTablet } from '../flowmap/FlowMapIcons';
import {
	PROTOTYPE_VIEWPORT_PRESETS,
	type PrototypeViewportKind,
} from '../prototypeDeviceViewport';

const ICONS: Record<PrototypeViewportKind, ComponentType<{ size?: number; className?: string }>> = {
	phone: IconPhone,
	tablet: IconTablet,
	desktop: IconDesktop,
};

type Props = {
	value: PrototypeViewportKind;
	onChange: (kind: PrototypeViewportKind) => void;
	className?: string;
	'aria-label'?: string;
};

export function DeviceViewportSwitcher({
	value,
	onChange,
	className = '',
	'aria-label': ariaLabel = 'Preview device',
}: Props) {
	return (
		<div
			className={`device-viewport-switch${className ? ` ${className}` : ''}`}
			role="group"
			aria-label={ariaLabel}
			data-testid="device-viewport-switch"
		>
			{(Object.keys(PROTOTYPE_VIEWPORT_PRESETS) as PrototypeViewportKind[]).map((kind) => {
				const preset = PROTOTYPE_VIEWPORT_PRESETS[kind];
				const active = value === kind;
				const Icon = ICONS[kind];
				return (
					<button
						key={kind}
						type="button"
						className={active ? 'is-active' : undefined}
						data-viewport={kind}
						aria-pressed={active}
						title={`${preset.label} · ${preset.width}×${preset.height}`}
						onClick={() => onChange(kind)}
					>
						<Icon size={16} className="device-viewport-switch__icon" />
						<span className="device-viewport-switch__label">{preset.label}</span>
					</button>
				);
			})}
		</div>
	);
}
