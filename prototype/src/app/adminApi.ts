import { apiFail } from './apiError';

export type AdminOverview = {
	totals: { total: number; today: number; last7Days: number; last30Days: number };
	actions: { id: number; action: 'suspend' | 'restore'; admin: string; account: string; createdAt: string }[];
};

export type AdminAccount = {
	id: number;
	login: string;
	name: string | null;
	email: string | null;
	plan: string;
	createdAt: string;
	lastSeenAt: string | null;
	suspendedAt: string | null;
	designs: number;
	lastUsedAt: string | null;
	used: boolean;
	isAdmin: boolean;
};

export type AdminAccountPage = { accounts: AdminAccount[]; next: number | null };

async function get<T>(path: string): Promise<T> {
	const res = await fetch(`/api/admin/${path}`, { credentials: 'include' });
	if (!res.ok) await apiFail(res, 'Could not load the admin panel');
	return res.json() as Promise<T>;
}

export const getAdminOverview = () => get<AdminOverview>('overview');

export const listAdminAccounts = (before?: number) =>
	get<AdminAccountPage>(before ? `accounts?before=${before}` : 'accounts');

export async function setAccountSuspended(id: number, suspend: boolean, confirm?: string) {
	const res = await fetch(`/api/admin/accounts/${id}/${suspend ? 'suspend' : 'restore'}`, {
		method: 'POST',
		credentials: 'include',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ confirm }),
	});
	if (!res.ok) await apiFail(res, 'Could not change the account');
}
