import { useState } from 'react';
import { Button, Modal } from '@bareframe/react';

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onPress={() => setOpen(true)}>Open settings</Button>
      <Modal isOpen={open} onOpenChange={setOpen} isDismissable showCloseButton title="Settings">
        Changes save as you go.
      </Modal>
    </>
  );
}
