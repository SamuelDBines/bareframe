import { useEffect, useState } from 'react';
import { Skeleton } from '@bareframe/react';

export default function Example() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 1500);
    return () => clearTimeout(t);
  }, []);
  return <div aria-live="polite">{ready ? <p>3 new comments since yesterday.</p> : <Skeleton lines={2} />}</div>;
}
