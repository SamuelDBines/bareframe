import { StatCard } from '@bareframe/react';

export default function Example() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))', gap: '0.75rem' }}>
      <StatCard label="Revenue" value="£12.4k" delta="+8%" trend="up" />
      <StatCard label="Refunds" value="£310" delta="+2%" trend="down" />
      <StatCard label="Open tickets" value="14" delta="No change" trend="neutral" />
    </div>
  );
}
