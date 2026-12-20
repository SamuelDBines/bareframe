import { useState } from 'react';
import { RadioGroup } from '@bareframe/react';

export default function Example() {
  const [channel, setChannel] = useState('email');
  return (
    <div>
      <RadioGroup aria-label="Send codes by" value={channel} onChange={setChannel} />
      <p>We will send your code by {channel}.</p>
    </div>
  );
}
