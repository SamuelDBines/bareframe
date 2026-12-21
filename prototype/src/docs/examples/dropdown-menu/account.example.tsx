import { DropdownMenu } from '@bareframe/react';

export default function Example() {
  return (
    <DropdownMenu
      label="Sam Bines"
      items={[
        { id: 'settings', label: 'Settings' },
        { id: 'billing', label: 'Billing' },
        { id: 'sign-out', label: 'Sign out' },
      ]}
    />
  );
}
