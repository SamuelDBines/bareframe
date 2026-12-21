import { Avatar } from '@bareframe/react';

export default function Example() {
  return (
    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
      <Avatar name="Ava Chen" size="sm" />
      <Avatar name="Ava Chen" size="md" />
      <Avatar name="Ava Chen" size="lg" />
    </div>
  );
}
