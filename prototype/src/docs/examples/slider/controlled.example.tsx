import { useState } from 'react';
import { Slider } from '@bareframe/react';

export default function Example() {
  const [volume, setVolume] = useState(60);
  return <Slider label="Volume" min={0} max={100} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />;
}
