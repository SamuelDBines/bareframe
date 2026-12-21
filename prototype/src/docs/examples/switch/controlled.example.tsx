import { useState } from 'react';
import { Switch } from '@bareframe/react';

export default function Example() {
  const [alerts, setAlerts] = useState(false);
  return (
    <div>
      <Switch label="Email alerts" checked={alerts} onChange={(e) => setAlerts(e.target.checked)} />
      <p>Email alerts are {alerts ? 'on' : 'off'}.</p>
    </div>
  );
}
