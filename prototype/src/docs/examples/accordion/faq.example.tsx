import { Accordion } from '@bareframe/react';

export default function Example() {
  return (
    <Accordion
      items={[
        { id: 'refunds', title: 'Can I get a refund?', content: 'Yes, within 30 days of purchase.' },
        { id: 'seats', title: 'How do seats work?', content: 'Each person who signs in uses one seat.' },
        { id: 'cancel', title: 'How do I cancel?', content: 'Go to Settings, then Billing, then Cancel plan.' },
      ]}
    />
  );
}
