import { useEffect, useState } from 'react';
import { Progress } from '@bareframe/react';

export default function Example() {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setValue((v) => (v >= 100 ? 0 : v + 10)), 600);
    return () => clearInterval(t);
  }, []);
  return <Progress label="Exporting screens" value={value} />;
}
