import { Checkbox } from '@bareframe/react';

export default function Example() {
  return (
    <fieldset>
      <legend>Notify me about</legend>
      <Checkbox label="Comments" defaultChecked />
      <Checkbox label="Mentions" defaultChecked />
      <Checkbox label="New releases" />
      <Checkbox label="Billing (managed by your admin)" defaultChecked disabled />
    </fieldset>
  );
}
