import { useState } from 'react';
import { DropdownMenu } from '@bareframe/react';

export default function Example() {
  const [last, setLast] = useState('');
  return (
    <div>
      <DropdownMenu
        label="Actions"
        items={[
          { id: 'rename', label: 'Rename' },
          { id: 'duplicate', label: 'Duplicate' },
          { id: 'delete', label: 'Delete' },
        ]}
        onAction={setLast}
      />
      <p>{last ? 'You chose: ' + last : 'Nothing chosen yet.'}</p>
    </div>
  );
}
