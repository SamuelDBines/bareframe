import { Table } from '@bareframe/react';

export default function Example() {
  return (
    <Table
      caption="API keys"
      columns={[
        { key: 'name', header: 'Name' },
        { key: 'created', header: 'Created' },
      ]}
      rows={[]}
      emptyMessage="No API keys yet. Create one to connect your tools."
    />
  );
}
