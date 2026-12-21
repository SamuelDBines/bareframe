import { useState } from 'react';
import { Accordion } from '@bareframe/react';

export default function Example() {
  const [open, setOpen] = useState<Set<string | number>>(new Set(['account']));
  return (
    <div>
      <Accordion
        expandedKeys={[...open].map(String)}
        onExpandedChange={setOpen}
        items={[
          { id: 'account', title: 'Account', content: 'Email and password.' },
          { id: 'privacy', title: 'Privacy', content: 'Who can see your projects.' },
        ]}
      />
      <p>Open: {[...open].join(', ') || 'none'}</p>
    </div>
  );
}
