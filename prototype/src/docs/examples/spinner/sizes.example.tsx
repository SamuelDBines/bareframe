import { Spinner } from '@bareframe/react';

export default function Example() {
  return (
    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
      <Spinner size="sm" label="Saving" />
      <Spinner size="md" label="Loading" />
      <Spinner size="lg" label="Loading dashboard" />
    </div>
  );
}
