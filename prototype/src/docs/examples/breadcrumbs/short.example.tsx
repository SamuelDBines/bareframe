import { Breadcrumbs } from '@bareframe/react';

export default function Example() {
  return <Breadcrumbs aria-label="Settings trail" items={[{ href: '#', label: 'Settings' }, { label: 'Billing' }]} />;
}
