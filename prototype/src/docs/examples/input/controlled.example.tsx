import { useState } from 'react';
import { Input } from '@bareframe/react';

export default function Example() {
  const [name, setName] = useState('Checkout flow');
  return (
    <div>
      <Input aria-label="Project name" value={name} onChange={setName} />
      <p>{name.length}/40 characters</p>
    </div>
  );
}
