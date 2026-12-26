import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDate, CalendarDateTime, getLocalTimeZone, today, type DateValue } from '@internationalized/date';
import { exampleText, fillableNodes, isFillable, type SampleDetails } from '@bareframe/designer-core';
import type { DesignNode, Page } from '../types';

/** The fields on a prototype page: what is in them, and filling them in with example details. */
export type PrototypeFields = {
	values: Record<string, unknown>;
	/** The person changed a field themselves. */
	change: (id: string, value: unknown) => void;
	/** The field whose list or calendar is showing. */
	open: string | null;
	setOpen: (id: string | null) => void;
	/** The field being filled in right now. */
	filling: string | null;
	/** Handlers that fill an empty field in when it is clicked. */
	clickToFill: (node: DesignNode) => React.DOMAttributes<HTMLElement> | undefined;
};

const TYPED = new Set(['field', 'input', 'textarea']);
/** These open a list or calendar of their own, so the first click is taken before they see it. */
const POPUPS = new Set(['select', 'combobox', 'datepicker']);

type Option = { value: string; label: string };
const optionsOf = (node: DesignNode) => (Array.isArray(node.instance?.props?.options) ? (node.instance.props.options as Option[]) : []);

/** Tomorrow, at 10:00 when the picker asks for a time. */
export function tomorrow(withTime: boolean, now: CalendarDate = today(getLocalTimeZone())): DateValue {
	const day = now.add({ days: 1 });
	return withTime ? new CalendarDateTime(day.year, day.month, day.day, 10, 0) : day;
}

/** What to fill a field in with, or undefined when there is nothing to pick from. */
export function exampleValue(node: DesignNode, sample: Required<SampleDetails>): unknown {
	const slug = node.instance!.definitionId;
	if (TYPED.has(slug)) return exampleText(node, sample);
	if (slug === 'checkbox') return true;
	if (slug === 'datepicker' || slug === 'calendar') return tomorrow(Boolean(node.instance!.props?.time));
	const options = optionsOf(node);
	const wanted = node.instance!.example?.trim().toLowerCase();
	const pick = (options.find((o) => o.label.toLowerCase() === wanted) ?? options[0])?.value;
	return slug === 'multiselect' ? pick && [pick] : pick;
}

/** Whether anyone, or the page itself, has put something in a field. */
export function isEmpty(node: DesignNode, values: Record<string, unknown>): boolean {
	const { definitionId, props = {} } = node.instance!;
	const value = node.id in values ? values[node.id] : definitionId === 'checkbox' ? props.checked : props.value;
	return value === undefined || value === null || value === '' || value === false || (Array.isArray(value) && value.length === 0);
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = () => window.matchMedia('(pointer: coarse)').matches;

export function usePrototypeFields(page: Page | null, sample: Required<SampleDetails>) {
	const [values, setValues] = useState<Record<string, unknown>>({});
	const [open, setOpen] = useState<string | null>(null);
	const [filling, setFilling] = useState<string | null>(null);
	/** Goes up whenever filling in should stop; a run that finds it changed gives up. */
	const run = useRef(0);
	const latest = useRef({ page, sample, values });
	latest.current = { page, sample, values };

	const stop = useCallback(() => {
		run.current += 1;
		setFilling(null);
	}, []);
	// Moving to another page, or closing the prototype, stops the typing.
	useEffect(
		() => () => {
			run.current += 1;
			setFilling(null);
			setOpen(null);
		},
		[page?.id],
	);

	const fill = useCallback(async (ids: string[]) => {
		const mine = ++run.current;
		const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
		const still = () => run.current === mine;
		const put = (id: string, value: unknown) => setValues((v) => ({ ...v, [id]: value }));
		const calm = reducedMotion();
		setOpen(null);
		for (const id of ids) {
			const node = latest.current.page?.nodes[id];
			if (!node || !isFillable(node) || !isEmpty(node, latest.current.values)) continue;
			const value = exampleValue(node, latest.current.sample);
			if (value === undefined) continue;
			setFilling(id);
			if (calm) {
				put(id, value);
				continue;
			}
			const slug = node.instance!.definitionId;
			if (ids.length > 1) {
				document.querySelector(`.proto__screen [data-node-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
				await wait(160);
				if (!still()) return;
			}
			if (TYPED.has(slug)) {
				const text = String(value);
				const pace = Math.min(55, 900 / text.length);
				for (let n = 1; n <= text.length; n++) {
					put(id, text.slice(0, n));
					await wait(pace);
					if (!still()) return;
				}
			} else if (slug === 'select' || slug === 'datepicker') {
				// Show what there is to choose from, then choose.
				setOpen(id);
				await wait(650);
				if (!still()) return;
				put(id, value);
				await wait(350);
				if (!still()) return;
				setOpen(null);
				await wait(200);
			} else {
				put(id, value);
				await wait(200);
			}
			if (!still()) return;
		}
		if (still()) setFilling(null);
	}, []);

	const change = useCallback(
		(id: string, value: unknown) => {
			stop();
			setValues((v) => ({ ...v, [id]: value }));
		},
		[stop],
	);

	const clickToFill = useCallback(
		(node: DesignNode): React.DOMAttributes<HTMLElement> | undefined => {
			const slug = node.instance?.definitionId ?? '';
			const typed = TYPED.has(slug);
			if ((!typed && !POPUPS.has(slug)) || !isEmpty(node, latest.current.values)) return undefined;
			if (typed) {
				return {
					// On a touch screen the first tap shows the example without bringing up the keyboard.
					onMouseDown: (e) => {
						if (touch()) e.preventDefault();
					},
					onClick: (e) => {
						const input = e.currentTarget.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
						if (!input || input.disabled) return;
						void fill([node.id]).then(() => {
							// Selected, so typing replaces the example.
							if (document.activeElement === input) input.select();
						});
					},
				};
			}
			const take = (e: React.SyntheticEvent) => {
				e.stopPropagation();
				e.preventDefault();
			};
			return {
				onPointerDownCapture: take,
				onMouseDownCapture: take,
				onClickCapture: (e) => {
					// The keyboard and screen readers open the list or calendar as usual.
					if (e.detail === 0) return;
					take(e);
					if (!e.currentTarget.querySelector(':disabled')) void fill([node.id]);
				},
			};
		},
		[fill],
	);

	const fields = useMemo<PrototypeFields>(
		() => ({ values, change, open, setOpen, filling, clickToFill }),
		[values, change, open, filling, clickToFill],
	);
	const fillable = useMemo(() => (page ? fillableNodes(page) : []), [page]);
	const toFill = page ? fillable.filter((id) => isEmpty(page.nodes[id]!, values)) : [];

	return {
		fields,
		hasFields: fillable.length > 0,
		/** Whether anything on this page is still empty. */
		canFill: toFill.length > 0,
		fillAll: () => void fill(toFill),
		stop,
		reset: useCallback(() => {
			stop();
			setOpen(null);
			setValues({});
		}, [stop]),
	};
}
