import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDraft, hasDraft, isStored, listDrafts, loadDraft, moveDraftsToAccount, renameDraft, saveDraft } from './drafts';

function fakeStorage(full = () => false) {
	const items = new Map<string, string>();
	return {
		items,
		get length() {
			return items.size;
		},
		key: (i: number) => [...items.keys()][i] ?? null,
		getItem: (k: string) => items.get(k) ?? null,
		setItem: (k: string, v: string) => {
			if (full()) throw new DOMException('full', 'QuotaExceededError');
			items.set(k, v);
		},
		removeItem: (k: string) => void items.delete(k),
	};
}

const reply = (status: number) => new Response('{}', { status, headers: { 'Content-Type': 'application/json' } });
const sent = (fetch: ReturnType<typeof vi.fn>) =>
	fetch.mock.calls.map(([, init]) => JSON.parse(init.body) as { id: string; document: { project: { name: string } } });

let storage: ReturnType<typeof fakeStorage>;
let isFull = false;

beforeEach(() => {
	isFull = false;
	storage = fakeStorage(() => isFull);
	vi.stubGlobal('localStorage', storage);
});

afterEach(() => vi.unstubAllGlobals());

describe('projects kept in this browser', () => {
	it('keeps each one until it is renamed or read back', () => {
		const a = createDraft('Walks');
		const b = createDraft('Shop');
		renameDraft(a, 'Long walks');
		expect(listDrafts().map((d) => d.name).sort()).toEqual(['Long walks', 'Shop']);
		expect(loadDraft(b)?.project.id).toBe(b);
	});

	it('ignores a damaged entry', () => {
		storage.items.set('bareframe.draft.bad', '{oops');
		expect(listDrafts()).toEqual([]);
		expect(hasDraft('bad')).toBe(false);
	});

	it('keeps the newest work on the page when storage is full, and says it is not stored', () => {
		const id = createDraft('Walks');
		isFull = true;
		const doc = loadDraft(id)!;
		expect(saveDraft(id, { ...doc, project: { ...doc.project, name: 'Newer' } })).toBe(false);
		expect(isStored(id)).toBe(false);
		expect(loadDraft(id)?.project.name).toBe('Newer');
		isFull = false;
		expect(saveDraft(id, loadDraft(id)!)).toBe(true);
		expect(isStored(id)).toBe(true);
	});

	it('still works when storage is blocked', async () => {
		vi.stubGlobal('localStorage', undefined);
		const id = createDraft('Walks');
		expect(listDrafts().map((d) => d.id)).toEqual([id]);
		vi.stubGlobal('fetch', vi.fn(async () => reply(201)));
		await moveDraftsToAccount();
		expect(listDrafts()).toEqual([]);
	});
});

describe('moving to an account', () => {
	it('sends each project once under its own id, however many ask at the same time', async () => {
		const id = createDraft('Walks');
		const fetch = vi.fn(async () => reply(201));
		vi.stubGlobal('fetch', fetch);
		await Promise.all([moveDraftsToAccount(), moveDraftsToAccount()]);
		await moveDraftsToAccount();
		expect(sent(fetch).map((b) => b.id)).toEqual([id]);
		expect(storage.items.size).toBe(0);
	});

	it('keeps the project here when the move fails', async () => {
		const id = createDraft('Walks');
		vi.stubGlobal('fetch', vi.fn(async () => reply(503)));
		await expect(moveDraftsToAccount()).rejects.toThrow();
		expect(hasDraft(id)).toBe(true);
	});

	it('keeps an edit made while it was on its way', async () => {
		const id = createDraft('Walks');
		vi.stubGlobal('fetch', vi.fn(async () => {
			renameDraft(id, 'Edited');
			return reply(201);
		}));
		await moveDraftsToAccount();
		expect(loadDraft(id)?.project.name).toBe('Edited');
	});

	it('adds a copy when the account already has a different version', async () => {
		const id = createDraft('Walks');
		const fetch = vi.fn().mockResolvedValueOnce(reply(409)).mockResolvedValueOnce(reply(201));
		vi.stubGlobal('fetch', fetch);
		await moveDraftsToAccount();
		const [, copy] = sent(fetch);
		expect(copy!.id).not.toBe(id);
		expect(copy!.document.project.name).toBe('Walks (browser copy)');
		expect(listDrafts()).toEqual([]);
	});
});
