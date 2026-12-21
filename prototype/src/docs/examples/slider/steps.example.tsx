import { useState } from 'react';
import { Slider } from '@bareframe/react';

export default function Example() {
  const [discount, setDiscount] = useState(15);
  return <Slider label="Discount (%)" min={0} max={50} step={5} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />;
}
