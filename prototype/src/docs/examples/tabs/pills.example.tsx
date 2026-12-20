import { Tabs } from '@bareframe/react';

export default function Example() {
  return (
    <Tabs
      variant="pills"
      defaultValue="all"
      items={[
        { id: 'all', label: 'All', content: '24 projects' },
        { id: 'mine', label: 'Mine', content: '6 projects' },
        { id: 'shared', label: 'Shared', content: '18 projects' },
      ]}
    />
  );
}
