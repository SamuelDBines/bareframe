import { useState } from 'react';
import { Button, Modal } from '@bareframe/react';

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="destructive" onPress={() => setOpen(true)}>Delete project</Button>
      <Modal
        isOpen={open}
        onOpenChange={setOpen}
        isDismissable
        title="Delete project?"
        footer={
          <>
            <Button variant="ghost" onPress={() => setOpen(false)}>Cancel</Button>
            <Button variant="destructive" onPress={() => setOpen(false)}>Delete</Button>
          </>
        }
      >
        This deletes the project and its screens. It cannot be undone.
      </Modal>
    </>
  );
}
