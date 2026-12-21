import { Slider } from '@bareframe/react';

export default function Example() {
  return <Slider label="Seats" min={1} max={10} value={3} disabled readOnly />;
}
