import { Tabs } from '@bareframe/react';

export default function Example() {
  return (
    <Tabs
      defaultValue="profile"
      items={[
        { id: 'profile', label: 'Profile', content: 'Name, photo and email.' },
        { id: 'security', label: 'Security', content: 'Password and two-factor sign-in.' },
        { id: 'billing', label: 'Billing', content: 'Plan, invoices and payment method.' },
      ]}
    />
  );
}
