import { useState } from 'react';
import { Checkbox } from '@bareframe/react';

export default function Example() {
  const [weekly, setWeekly] = useState(true);
  return (
    <div>
      <Checkbox label="Send me a weekly summary" checked={weekly} onChange={(e) => setWeekly(e.target.checked)} />
      <p>{weekly ? 'You will get a summary every Monday.' : 'No summary emails.'}</p>
    </div>
  );
}
