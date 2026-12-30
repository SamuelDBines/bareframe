import { Link } from 'react-router-dom';
import { githubSignInUrl, useAuth } from '../auth/AuthContext';
import { signInPath } from '../auth/signIn';
import { githubAuthReturnTo } from '../sites/urls';

/** Signs in and comes back to `next`. Goes straight to GitHub when that is the only way in. */
export function SignInButton({ next, className }: { next: string; className: string }) {
	const { emailSignIn } = useAuth();
	return emailSignIn ? (
		<Link className={className} to={signInPath(next)}>
			Sign in
		</Link>
	) : (
		<a className={className} href={githubSignInUrl(githubAuthReturnTo(next))}>
			Sign in with GitHub
		</a>
	);
}
