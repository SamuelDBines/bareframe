import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { loadTelemetry } from './initTelemetry';

export function Telemetry() {
	const { pathname } = useLocation();
	useEffect(() => loadTelemetry(pathname), [pathname]);
	return null;
}
