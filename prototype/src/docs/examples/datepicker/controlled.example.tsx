import { useState } from 'react';
import { DatePicker } from '@bareframe/react';

export default function Example() {
  const [due, setDue] = useState('');
  return (
    <div>
      <DatePicker label="Due date" onChange={(d) => setDue(d ? d.toString() : '')} />
      <p>{due ? 'Due ' + due : 'No due date.'}</p>
    </div>
  );
}
