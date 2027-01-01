import { useMemo, useSyncExternalStore } from 'react';
import { createEmptyProjectDocument, defaultNewId, type ProjectDocument } from '@bareframe/designer-core';
import { ApiError } from '../app/apiError';
import { importProject } from './projectApi';

/**
 * Projects made without an account. They stay in this browser, one entry each, under the id they
 * keep when signing in moves them to an account.
 */
const PREFIX = 'bareframe.draft.';

export type DraftSummary = { id: string; name: string; updatedAt: string };
type Stored = { document: ProjectDocument; updatedAt: string };

/** Work the browser refused to store (full, or blocked). It lasts until the page is closed. */
const unsaved = new Map<string, string>();
const listeners = new Set<() => void>();
let revision = 0;

function changed() {
	revision += 1;
	for (const listener of listeners) listener();
}

function onStorage(e: StorageEvent) {
	if (e.key === null || e.key.startsWith(PREFIX)) changed();
}

function subscribe(listener: () => void) {
	if (listeners.size === 0) window.addEventListener('storage', onStorage);
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
		if (listeners.size === 0) window.removeEventListener('storage', onStorage);
	};
}

function read(id: string): string | null {
	const held = unsaved.get(id);
	if (held) return held;
	try {
		return localStorage.getItem(PREFIX + id);
	} catch {
		return null;
	}
}

function parse(raw: string | null): Stored | null {
	try {
		const stored = raw ? (JSON.parse(raw) as Stored) : null;
		return stored?.document?.project?.pages ? stored : null;
	} catch {
		return null;
	}
}

function draftIds(): string[] {
	const ids = new Set(unsaved.keys());
	try {
		for (let i = 0; i < localStorage.length; i += 1) {
			const key = localStorage.key(i);
			if (key?.startsWith(PREFIX)) ids.add(key.slice(PREFIX.length));
		}
	} catch {
		/* Storage is blocked: only what this page holds. */
	}
	return [...ids];
}

export const draftKey = (id: string) => PREFIX + id;
export const hasDraft = (id: string) => parse(read(id)) !== null;
export const loadDraft = (id: string) => parse(read(id))?.document ?? null;
/** False when the browser wouldn't store it, so closing the page loses it. */
export const isStored = (id: string) => !unsaved.has(id);

export function listDrafts(): DraftSummary[] {
	return draftIds()
		.flatMap((id) => {
			const stored = parse(read(id));
			return stored ? [{ id, name: stored.document.project.name, updatedAt: stored.updatedAt }] : [];
		})
		.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function saveDraft(id: string, document: ProjectDocument): boolean {
	const isNew = read(id) === null;
	const raw = JSON.stringify({ document, updatedAt: new Date().toISOString() } satisfies Stored);
	try {
		localStorage.setItem(PREFIX + id, raw);
		unsaved.delete(id);
	} catch {
		unsaved.set(id, raw);
	}
	if (isNew) changed();
	return isStored(id);
}

export function createDraft(name: string): string {
	const id = crypto.randomUUID();
	saveDraft(id, createEmptyProjectDocument(id, name, 'light', { newId: defaultNewId }));
	return id;
}

export function renameDraft(id: string, name: string) {
	const document = loadDraft(id);
	if (!document) return;
	saveDraft(id, { ...document, project: { ...document.project, name } });
	changed();
}

export function deleteDraft(id: string) {
	unsaved.delete(id);
	try {
		localStorage.removeItem(PREFIX + id);
	} catch {
		/* Nothing was stored. */
	}
	changed();
}

async function moveAll() {
	for (const { id } of listDrafts()) {
		const raw = read(id);
		const document = parse(raw)?.document;
		if (!document) continue;
		try {
			await importProject(id, document);
		} catch (e) {
			if (!(e instanceof ApiError) || e.status !== 409) throw e;
			// It moved before and was changed in both places. Keep this one as well, under a new id.
			const copy = crypto.randomUUID();
			saveDraft(copy, { ...document, project: { ...document.project, name: `${document.project.name.slice(0, 62)} (browser copy)` } });
			deleteDraft(id);
			await importProject(copy, loadDraft(copy)!);
			deleteDraft(copy);
			continue;
		}
		// Edited in another tab while it was on its way: leave that for next time.
		if (read(id) === raw) deleteDraft(id);
	}
}

let moving: Promise<void> | null = null;

/** Move every project in this browser to the account that just signed in. Anything that fails stays here. */
export function moveDraftsToAccount(): Promise<void> {
	// One tab at a time: the next finds nothing left to move.
	moving ??= (async () => {
		if (listDrafts().length === 0) return;
		if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request('bareframe.drafts', moveAll);
		else await moveAll();
	})().finally(() => {
		moving = null;
	});
	return moving;
}

export function useDrafts(): DraftSummary[] {
	const rev = useSyncExternalStore(subscribe, () => revision);
	// eslint-disable-next-line react-hooks/exhaustive-deps
	return useMemo(listDrafts, [rev]);
}

export function useHasDraft(id: string | undefined): boolean {
	return useSyncExternalStore(subscribe, () => Boolean(id) && hasDraft(id!));
}
