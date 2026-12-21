import { useState } from 'react';
import { Button, Drawer } from '@bareframe/react';

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onPress={() => setOpen(true)}>Filters</Button>
      <Drawer isOpen={open} onOpenChange={setOpen} isDismissable title="Filters">
        Filter by status, owner, or date.
      </Drawer>
    </>
  );
}
