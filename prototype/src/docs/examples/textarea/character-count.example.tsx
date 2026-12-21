import { useState } from 'react';
import { Textarea } from '@bareframe/react';

export default function Example() {
  const [bio, setBio] = useState('');
  return (
    <div>
      <Textarea aria-label="Short bio" maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} />
      <p>{160 - bio.length} characters left</p>
    </div>
  );
}
