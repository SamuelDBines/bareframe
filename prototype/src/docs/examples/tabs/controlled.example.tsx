import { useState } from 'react';
import { Tabs } from '@bareframe/react';

export default function Example() {
  const [tab, setTab] = useState('week');
  return (
    <div>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { id: 'day', label: 'Day', content: 'Today' },
          { id: 'week', label: 'Week', content: 'This week' },
          { id: 'month', label: 'Month', content: 'This month' },
        ]}
      />
      <p>Showing: {tab}</p>
    </div>
  );
}
