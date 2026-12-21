import { useState } from 'react';
import { Button, Field, Modal } from '@bareframe/react';

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onPress={() => setOpen(true)}>Invite teammate</Button>
      <Modal
        isOpen={open}
        onOpenChange={setOpen}
        isDismissable
        title="Invite teammate"
        footer={<Button onPress={() => setOpen(false)}>Send invite</Button>}
      >
        <Field label="Email" type="email" />
      </Modal>
    </>
  );
}
