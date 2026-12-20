import { Accordion } from '@bareframe/react';

export default function Example() {
  return (
    <Accordion
      defaultExpandedKeys={[]}
      items={[
        { id: 'shipping', title: 'Shipping', content: 'Free over £50.' },
        { id: 'returns', title: 'Returns', content: 'Free within 30 days.' },
      ]}
    />
  );
}
