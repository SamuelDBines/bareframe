import { IconBlocks, IconSettings } from '../flowmap/FlowMapIcons';

export type PanelName = 'add' | 'settings';

type Props = { panel: PanelName | null; onChange: (panel: PanelName | null) => void; addLabel: string };

/** Opens one side panel at a time on windows too small for both. Hidden where both fit. */
export function PanelTabs({ panel, onChange, addLabel }: Props) {
	const tabs = [
		{ id: 'add', label: addLabel, Icon: IconBlocks },
		{ id: 'settings', label: 'Settings', Icon: IconSettings },
	] as const;
	return (
		<div className="panel-tabs" role="group" aria-label="Side panels">
			{tabs.map(({ id, label, Icon }) => (
				<button key={id} type="button" aria-expanded={panel === id} data-testid={`panel-${id}`} onClick={() => onChange(panel === id ? null : id)}>
					<Icon />
					{label}
				</button>
			))}
		</div>
	);
}
