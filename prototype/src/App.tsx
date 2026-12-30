import { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
const ComponentDetailPage = lazy(() =>
	import('./pages/components/ComponentDetail').then((m) => ({ default: m.ComponentDetailPage })),
);
import { ComponentsGallery } from './pages/components/ComponentsGallery';
import { ComponentsLayout } from './pages/components/ComponentsLayout';
import { GettingStartedPage } from './pages/components/GettingStartedPage';
import { MigratingToReactPage } from './pages/components/MigratingToReactPage';
import { McpPage } from './pages/components/McpPage';
import { TokensPage } from './pages/components/TokensPage';
import { LandingPage } from './pages/site/Landing';
import { ExamplePage, SharedExamplePage } from './pages/site/ExamplePage';
import { ExamplesPage } from './pages/site/ExamplesPage';
import { SignInPage } from './pages/site/SignIn';
import { SignUpPage } from './pages/site/SignUp';
import { AuthProvider } from './auth/AuthContext';
import { Telemetry } from './telemetry/Telemetry';
import { ThemeProvider } from './theme/ThemeContext';
import { LegacyDesignerRedirect } from './LegacyDesignerRedirect';
import { AccountSettingsPage } from './pages/app/AccountSettingsPage';
import { AdminPage } from './pages/app/AdminPage';
import { AppHomePage } from './pages/app/AppHomePage';
import { AppProjectPage, ProjectRedirect } from './pages/app/AppProjectPage';
import { ShareCanvasPage } from './pages/app/ShareCanvasPage';

function DocsRedirect() {
	const { pathname } = useLocation();
	const rest = pathname.replace(/^\/docs\/?/, '');
	return <Navigate to={rest ? `/components/${rest}` : '/components'} replace />;
}

export default function App() {
	return (
		<ThemeProvider>
			<AuthProvider>
			<LegacyDesignerRedirect />
			<HashRouter>
				<Telemetry />
				<Routes>
					<Route element={<AppShell />}>
						<Route index element={<LandingPage />} />
						<Route path="pricing" element={<Navigate to="/" replace />} />
						<Route path="examples" element={<ExamplesPage />} />
						<Route path="sign-up" element={<SignUpPage />} />
						<Route path="sign-in" element={<SignInPage />} />

						<Route path="docs/*" element={<DocsRedirect />} />
						<Route path="docs" element={<Navigate to="/components" replace />} />

						<Route path="components" element={<ComponentsLayout />}>
							<Route index element={<ComponentsGallery />} />
							<Route path="tokens" element={<TokensPage />} />
							<Route path="mcp" element={<McpPage />} />
							<Route path="migrating" element={<MigratingToReactPage />} />
							<Route path="start" element={<GettingStartedPage />} />
							<Route path=":slug" element={
								<Suspense fallback={<p className="card">Loading component docs…</p>}>
									<ComponentDetailPage />
								</Suspense>
							} />
						</Route>

						<Route path="admin" element={<AdminPage />} />
						<Route path="app/settings" element={<AccountSettingsPage />} />
						<Route path="app" element={<AppHomePage />} />
						<Route path="app/project/:projectId" element={<AppProjectPage />} />
						<Route path="app/project/:projectId/*" element={<ProjectRedirect />} />
						<Route path="app/product/*" element={<Navigate to="/app" replace />} />

						<Route path="share/:token" element={<ShareCanvasPage />} />
						<Route path="demo/share-canvas" element={<SharedExamplePage />} />
						<Route path="demo/flow-map" element={<Navigate to="/demo/journey-review" replace />} />
						<Route path="demo/:slug" element={<ExamplePage />} />

						<Route path="designer/*" element={<Navigate to="/app" replace />} />

						<Route path="*" element={<Navigate to="/" replace />} />
					</Route>
				</Routes>
			</HashRouter>
			</AuthProvider>
		</ThemeProvider>
	);
}
