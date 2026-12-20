import { useState } from 'react';
import { Button, Drawer } from '@bareframe/react';

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onPress={() => setOpen(true)}>View order #1042</Button>
      <Drawer isOpen={open} onOpenChange={setOpen} isDismissable title="Order #1042">
        <p>2 items · £48.00 · Paid</p>
        <Button variant="secondary" onPress={() => setOpen(false)}>Close</Button>
      </Drawer>
    </>
  );
}
