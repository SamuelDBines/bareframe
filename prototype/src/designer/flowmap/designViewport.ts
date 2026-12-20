import type { DesignDevice } from '@bareframe/designer-core';
import { FLOW_CARD_SIZES } from './flowMapLayout';
import {
	PROTOTYPE_VIEWPORT_PRESETS,
	type PrototypeViewportKind,
} from '../prototypeDeviceViewport';

/** Design generation uses the same breakpoints as map preview and prototype. */
export function designDeviceToViewport(device: DesignDevice): PrototypeViewportKind {
	return device;
}

export function viewportToDesignDevice(kind: PrototypeViewportKind): DesignDevice {
	return kind;
}

/** Card thumbnails render the screen at the device's own width, scaled down to fit the card. */
export function mapThumbSizeForDevice(device: DesignDevice): { width: number; height: number; scale: number } {
	const preset = PROTOTYPE_VIEWPORT_PRESETS[device];
	const card = FLOW_CARD_SIZES[device];
	// The card has a 1px border each side.
	const scale = (card.w - 2) / preset.width;
	// Tall enough to fill the card's thumbnail area once scaled.
	const height = Math.ceil(card.thumbH / scale);
	return { width: preset.width, height, scale };
}