import { HashRouter, Route, Routes } from 'react-router-dom';
import { DesignerAppShell } from './components/DesignerAppShell';
import { AuthProvider } from './auth/AuthContext';
import { Telemetry } from './telemetry/Telemetry';
import { ThemeProvider } from './theme/ThemeContext';
import { AgentSettingsPage } from './pages/designer/AgentSettings';
import { DesignerDashboard } from './pages/designer/Dashboard';
import { DesignerEditor } from './pages/designer/Editor';
import { DesignerLayout } from './pages/designer/DesignerLayout';
import { ExportPage } from './pages/designer/Export';
import { RecordingsPage } from './pages/designer/Recordings';
import { ProjectSettingsPage } from './pages/designer/ProjectSettings';
import { ThemesWorkspace } from './pages/designer/ThemesWorkspace';
import { ExtensionSetupPage } from './pages/app/ExtensionSetupPage';
import { NewProductPage } from './pages/designer/NewProductPage';
import { PackageGeneratingPage } from './pages/designer/PackageGeneratingPage';
import { PackageReviewPage } from './pages/designer/PackageReviewPage';
import { ExamplePage } from './pages/site/ExamplePage';
import { SharePackagePage } from './pages/designer/SharePackagePage';

export default function DesignerApp() {
	return (
		<ThemeProvider>
			<AuthProvider>
				<HashRouter>
					<Telemetry />
					<Routes>
						<Route element={<DesignerAppShell />}>
							<Route path="editor" element={<DesignerEditor />} />
							<Route path="editor/:projectId" element={<DesignerEditor />} />
							<Route element={<DesignerLayout />}>
								<Route index element={<DesignerDashboard />} />
								<Route path="product/new" element={<NewProductPage />} />
								<Route path="product/generating/:jobId" element={<PackageGeneratingPage />} />
								<Route path="product/:packageId" element={<PackageReviewPage />} />
								<Route path="demo/package-review" element={<PackageReviewPage demo />} />
								<Route path="demo/flow-map" element={<ExamplePage slug="find-a-walk" />} />
								<Route path="share/:token" element={<SharePackagePage />} />
								<Route path="themes" element={<ThemesWorkspace />} />
								<Route path="theme" element={<ThemesWorkspace />} />
								<Route path="tokens" element={<ThemesWorkspace />} />
								<Route path="export" element={<ExportPage />} />
								<Route path="settings/agent" element={<AgentSettingsPage />} />
								<Route path="settings/project/:projectId" element={<ProjectSettingsPage />} />
								<Route path="recordings/:projectId" element={<RecordingsPage />} />
								<Route path="settings/project/:projectId/extension" element={<ExtensionSetupPage />} />
							</Route>
						</Route>
					</Routes>
				</HashRouter>
			</AuthProvider>
		</ThemeProvider>
	);
}
