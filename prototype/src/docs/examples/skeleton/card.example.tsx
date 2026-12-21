import { Card, Skeleton } from '@bareframe/react';

export default function Example() {
  return (
    <Card title="Loading report">
      <Skeleton lines={4} />
    </Card>
  );
}
