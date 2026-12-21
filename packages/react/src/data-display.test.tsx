import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Avatar, EmptyState, StatCard, Table } from './data-display';

describe('data display', () => {
	it('renders demo table', () => {
		render(<Table />);
		expect(screen.getByRole('table')).toBeInTheDocument();
		expect(screen.getByText('Ava Chen')).toBeInTheDocument();
	});

	it('renders empty state', () => {
		render(<EmptyState title="Nothing here" description="Try creating a project." />);
		expect(screen.getByText('Nothing here')).toBeInTheDocument();
	});

	it('renders stat card', () => {
		render(<StatCard label="Users" value="1,024" />);
		expect(screen.getByText('1,024')).toBeInTheDocument();
	});

	it('renders avatar with accessible name', () => {
		render(<Avatar name="Ada Lovelace" />);
		expect(screen.getByRole('img', { name: 'Ada Lovelace' })).toHaveTextContent('AL');
	});

	it('has no axe violations on table', async () => {
		const { container } = render(<Table />);
		expect(await axe(container)).toHaveNoViolations();
	});

	it('renders your own columns and rows', () => {
		render(
			<Table
				caption="Invoices"
				columns={[
					{ key: 'number', header: 'Invoice' },
					{ key: 'amount', header: 'Amount', align: 'end' },
				]}
				rows={[{ number: '#1042', amount: '£48.00' }]}
			/>,
		);
		expect(screen.getByRole('table', { name: 'Invoices' })).toBeInTheDocument();
		expect(screen.getByRole('columnheader', { name: 'Invoice' })).toBeInTheDocument();
		expect(screen.getByRole('cell', { name: '£48.00' })).toHaveClass('bf-table__cell--end');
		expect(screen.queryByText('Ava Chen')).not.toBeInTheDocument();
	});

	it('says why a table is empty', () => {
		render(<Table columns={[{ key: 'name', header: 'Name' }]} rows={[]} emptyMessage="No keys yet." />);
		expect(screen.getByRole('cell', { name: 'No keys yet.' })).toBeInTheDocument();
	});

	it('colours a stat card delta by trend', () => {
		render(<StatCard label="Conversion" value="3.1%" delta="-0.4 pts" trend="down" />);
		expect(screen.getByText('-0.4 pts')).toHaveClass('bf-stat-card__delta--down');
	});
});
