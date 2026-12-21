import { Avatar } from '@bareframe/react';

export default function Example() {
  return (
    <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
      <Avatar name="Jordan Lee" size="sm" />
      <span>Jordan Lee commented on Checkout</span>
    </div>
  );
}
