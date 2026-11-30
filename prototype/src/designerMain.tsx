import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DesignerApp from './DesignerApp';
import '../../packages/react/src/styles/bareframe-ui.css';
import './index.css';
import './designer/designer-ui.css';
import { initTelemetryScript } from './telemetry/initTelemetry';

document.documentElement.classList.add('designer-app');
document.documentElement.setAttribute('data-bf-theme', 'simple');

initTelemetryScript();

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<DesignerApp />
	</StrictMode>,
);