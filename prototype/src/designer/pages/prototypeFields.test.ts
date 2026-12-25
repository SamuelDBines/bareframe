import { describe, expect, it } from 'vitest';
import { CalendarDate } from '@internationalized/date';
import { DEFAULT_SAMPLE, type DesignNode } from '@bareframe/designer-core';
import { exampleValue, isEmpty, tomorrow } from './prototypeFields';

const block = (definitionId: string, props: Record<string, unknown> = {}, example?: string) =>
	({ id: 'n', type: 'instance', children: [], instance: { definitionId, variantKey: 'default', props, example } }) as unknown as DesignNode;
const options = [
	{ value: '1', label: '1 hour' },
	{ value: '2', label: '2 hours' },
];

describe('filling fields in', () => {
	it('picks tomorrow, at 10:00 when there is a time, across the end of a year', () => {
		const newYearsEve = new CalendarDate(2026, 12, 31);
		expect(tomorrow(false, newYearsEve).toString()).toBe('2027-01-01');
		expect(tomorrow(true, newYearsEve).toString()).toBe('2027-01-01T10:00:00');
	});

	it('picks the option named as the example, or else the first', () => {
		expect(exampleValue(block('select', { options }), DEFAULT_SAMPLE)).toBe('1');
		expect(exampleValue(block('combobox', { options }, '2 Hours'), DEFAULT_SAMPLE)).toBe('2');
		expect(exampleValue(block('multiselect', { options }), DEFAULT_SAMPLE)).toEqual(['1']);
		expect(exampleValue(block('select'), DEFAULT_SAMPLE)).toBeUndefined();
	});

	it('leaves alone anything that already has a value', () => {
		expect(isEmpty(block('field'), {})).toBe(true);
		expect(isEmpty(block('field'), { n: 'Sam' })).toBe(false);
		expect(isEmpty(block('field', { value: 'Sam' }), { n: '' })).toBe(true);
		expect(isEmpty(block('select', { value: '1', options }), {})).toBe(false);
		expect(isEmpty(block('checkbox', { checked: true }), {})).toBe(false);
		expect(isEmpty(block('checkbox', { checked: true }), { n: false })).toBe(true);
		expect(isEmpty(block('multiselect'), { n: [] })).toBe(true);
	});
});
