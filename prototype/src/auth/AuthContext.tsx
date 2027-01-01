import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from 'react';
import { draftKey, moveDraftsToAccount } from '../designer/drafts';
import { githubSignInUrl as buildGithubSignInUrl } from './signIn';

export type AuthUser = {
	id: number;
	login: string;
	name: string | null;
	avatarUrl: string | null;
	email: string | null;
	/** Has signed in with GitHub, rather than only by email. */
	github?: boolean;
};

type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'unavailable';

type AuthContextValue = {
	status: AuthStatus;
	user: AuthUser | null;
	/** False when this workspace runs without AI; AI-only features are hidden rather than failing. */
	aiAvailable: boolean;
	/** True when people can sign in with a code sent by email, as well as with GitHub. */
	emailSignIn: boolean;
	refresh: () => Promise<void>;
	signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

let apiAvailability: 'unknown' | 'available' | 'missing' = 'unknown';

async function probeApiAvailable(): Promise<boolean> {
	if (apiAvailability === 'available') return true;
	if (apiAvailability === 'missing') return false;
	try {
		const res = await fetch('/api/healthz', { credentials: 'same-origin' });
		if (!res.ok) {
			apiAvailability = 'missing';
			return false;
		}
		apiAvailability = 'available';
		return true;
	} catch {
		apiAvailability = 'missing';
		return false;
	}
}

async function fetchMe(): Promise<{ user: AuthUser | null; aiAvailable: boolean; emailSignIn: boolean }> {
	const res = await fetch('/api/me', { credentials: 'include' });
	if (!res.ok) throw new Error(`me ${res.status}`);
	const data = (await res.json()) as { user: AuthUser | null; features?: { ai?: boolean; emailSignIn?: boolean } };
	return { user: data.user ?? null, aiAvailable: data.features?.ai !== false, emailSignIn: data.features?.emailSignIn === true };
}

export function AuthProvider({ children }: { children: ReactNode }) {
	const [status, setStatus] = useState<AuthStatus>('loading');
	const [user, setUser] = useState<AuthUser | null>(null);
	const [aiAvailable, setAiAvailable] = useState(true);
	const [emailSignIn, setEmailSignIn] = useState(false);

	const refresh = useCallback(async () => {
		try {
			const hasApi = await probeApiAvailable();
			if (!hasApi) {
				setUser(null);
				setStatus('anonymous');
				return;
			}
			const me = await fetchMe();
			// Before anyone sees their projects: work done without an account joins them. What can't move stays listed.
			if (me.user) await moveDraftsToAccount().catch((e) => console.warn('Could not move projects to the account', e));
			setUser(me.user);
			setAiAvailable(me.aiAvailable);
			setEmailSignIn(me.emailSignIn);
			setStatus(me.user ? 'authenticated' : 'anonymous');
		} catch {
			setUser(null);
			setStatus('unavailable');
		}
	}, []);

	useEffect(() => {
		void refresh();
	}, [refresh]);

	// A project leaving this browser may mean the person signed in from another tab.
	useEffect(() => {
		if (user) return;
		const onStorage = (e: StorageEvent) => {
			if (e.newValue === null && e.key?.startsWith(draftKey(''))) void refresh();
		};
		window.addEventListener('storage', onStorage);
		return () => window.removeEventListener('storage', onStorage);
	}, [refresh, user]);

	const signOut = useCallback(async () => {
		try {
			if (await probeApiAvailable()) {
				await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
			}
			setUser(null);
			setStatus('anonymous');
		} catch {
			setUser(null);
			setStatus('unavailable');
		}
	}, []);

	const value = useMemo(
		() => ({ status, user, aiAvailable, emailSignIn, refresh, signOut }),
		[status, user, aiAvailable, emailSignIn, refresh, signOut],
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error('useAuth requires AuthProvider');
	return ctx;
}

export function githubSignInUrl(returnTo?: string): string {
	return buildGithubSignInUrl(returnTo);
}
