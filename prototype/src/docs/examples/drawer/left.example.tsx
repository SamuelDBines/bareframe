import { useState } from 'react';
import { Button, Drawer } from '@bareframe/react';

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onPress={() => setOpen(true)}>Menu</Button>
      <Drawer side="left" isOpen={open} onOpenChange={setOpen} isDismissable title="Menu">
        <nav aria-label="Main">Projects · Examples · Settings</nav>
      </Drawer>
    </>
  );
}
