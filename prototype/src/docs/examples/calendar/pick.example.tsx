import { useState } from 'react';
import { Calendar } from '@bareframe/react';

export default function Example() {
  const [picked, setPicked] = useState('');
  return (
    <div>
      <Calendar aria-label="Delivery date" onChange={(d) => setPicked(d.toString())} />
      <p>{picked ? 'Delivery on ' + picked : 'No date picked yet.'}</p>
    </div>
  );
}
