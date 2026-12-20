import { Badge, Table } from '@bareframe/react';

export default function Example() {
  return (
    <Table
      caption="Invoices"
      columns={[
        { key: 'number', header: 'Invoice' },
        { key: 'status', header: 'Status' },
        { key: 'amount', header: 'Amount', align: 'end' },
      ]}
      rows={[
        { number: '#1042', status: <Badge variant="success">Paid</Badge>, amount: '£48.00' },
        { number: '#1043', status: <Badge variant="warning">Due</Badge>, amount: '£120.00' },
      ]}
    />
  );
}
