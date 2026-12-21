import { forwardRef, type ReactNode } from 'react';
import { cn } from './utils/cn';
import { Button } from './Button/Button';

export type TableColumn = { key: string; header: ReactNode; align?: 'start' | 'end' };

export type TableProps = {
	columns?: TableColumn[];
	rows?: Record<string, ReactNode>[];
	/** Shown above the table and used as its accessible name. */
	caption?: ReactNode;
	/** Shown when `rows` is empty. */
	emptyMessage?: ReactNode;
	striped?: boolean;
	className?: string;
};

const DEMO_COLUMNS: TableColumn[] = [
	{ key: 'name', header: 'Name' },
	{ key: 'role', header: 'Role' },
	{ key: 'status', header: 'Status' },
];
const DEMO_ROWS: Record<string, ReactNode>[] = [
	{ name: 'Ava Chen', role: 'Designer', status: 'Active' },
	{ name: 'Jordan Lee', role: 'Engineer', status: 'Active' },
];

export const Table = forwardRef<HTMLDivElement, TableProps>(function Table(
	{ columns = DEMO_COLUMNS, rows = DEMO_ROWS, caption, emptyMessage = 'No rows to show.', striped, className },
	ref,
) {
	return (
		<div ref={ref} className={cn('bf-table-wrap', className)}>
			<table className={cn('bf-table', striped && 'bf-table--striped')}>
				{caption ? <caption className="bf-table__caption">{caption}</caption> : null}
				<thead>
					<tr>
						{columns.map((c) => (
							<th key={c.key} scope="col" className={c.align === 'end' ? 'bf-table__cell--end' : undefined}>
								{c.header}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.length === 0 ? (
						<tr>
							<td colSpan={columns.length} className="bf-table__empty">
								{emptyMessage}
							</td>
						</tr>
					) : (
						rows.map((row, i) => (
							<tr key={i}>
								{columns.map((c) => (
									<td key={c.key} className={c.align === 'end' ? 'bf-table__cell--end' : undefined}>
										{row[c.key]}
									</td>
								))}
							</tr>
						))
					)}
				</tbody>
			</table>
		</div>
	);
});

export const EmptyState = forwardRef<
	HTMLDivElement,
	{ title?: string; description?: string; actionLabel?: string; onAction?: () => void; className?: string }
>(function EmptyState(
	{
		title = 'No projects yet',
		description = 'Create your first project to see it here.',
		actionLabel = 'Create project',
		onAction,
		className,
	},
	ref,
) {
	return (
		<div ref={ref} className={cn('bf-empty', className)}>
			<div className="bf-empty__icon" aria-hidden>
				◇
			</div>
			<h3>{title}</h3>
			<p>{description}</p>
			<Button size="sm" onPress={onAction}>
				{actionLabel}
			</Button>
		</div>
	);
});

export const StatCard = forwardRef<
	HTMLDivElement,
	{
		label?: string;
		value?: string;
		delta?: string;
		/** Colours the delta: up is good news, down is bad, neutral is no change. */
		trend?: 'up' | 'down' | 'neutral';
		className?: string;
	}
>(function StatCard({ label = 'Active users', value = '12.4k', delta = '+8.2%', trend = 'up', className }, ref) {
	return (
		<div ref={ref} className={cn('bf-stat-card', className)}>
			<p className="bf-stat-card__label">{label}</p>
			<p className="bf-stat-card__value">{value}</p>
			<p className={cn('bf-stat-card__delta', `bf-stat-card__delta--${trend}`)}>{delta}</p>
		</div>
	);
});

export const Avatar = forwardRef<
	HTMLSpanElement | HTMLImageElement,
	{ name?: string; size?: 'sm' | 'md' | 'lg'; src?: string; className?: string }
>(function Avatar({ name = 'Sam', size = 'md', src, className }, ref) {
	const initials = name
		.split(' ')
		.map((p) => p[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();
	if (src) {
		return (
			<img
				ref={ref as React.Ref<HTMLImageElement>}
				className={cn('bf-avatar', `bf-avatar--${size}`, className)}
				src={src}
				alt={name}
			/>
		);
	}
	return (
		<span
			ref={ref as React.Ref<HTMLSpanElement>}
			className={cn('bf-avatar', `bf-avatar--${size}`, className)}
			role="img"
			aria-label={name}
		>
			{initials}
		</span>
	);
});
