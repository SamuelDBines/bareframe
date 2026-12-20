import { FLOW_CARD_WIDTH, FLOW_THUMB_HEIGHT, type DesignDevice } from '@bareframe/designer-core';
import {
	PROTOTYPE_VIEWPORT_PRESETS,
	type PrototypeViewportKind,
} from '../prototypeDeviceViewport';

/** Inner width of a map card (it has a 1px border each side). */
const MAP_THUMB_WIDTH = FLOW_CARD_WIDTH - 2;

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
	const scale = MAP_THUMB_WIDTH / preset.width;
	// Tall enough to fill the card's thumbnail area once scaled.
	const height = Math.ceil(FLOW_THUMB_HEIGHT / scale);
	return { width: preset.width, height, scale };
}