import { Breadcrumbs } from '@bareframe/react';

export default function Example() {
  return (
    <Breadcrumbs
      items={[
        { href: '#', label: 'Projects' },
        { href: '#', label: 'Checkout flow' },
        { label: 'Payment screen' },
      ]}
    />
  );
}
