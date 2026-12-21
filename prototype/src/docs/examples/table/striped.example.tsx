import { Table } from '@bareframe/react';

export default function Example() {
  return (
    <Table
      striped
      caption="Usage this week"
      columns={[
        { key: 'day', header: 'Day' },
        { key: 'screens', header: 'Screens designed', align: 'end' },
      ]}
      rows={[
        { day: 'Monday', screens: 12 },
        { day: 'Tuesday', screens: 9 },
        { day: 'Wednesday', screens: 15 },
        { day: 'Thursday', screens: 7 },
      ]}
    />
  );
}
