import { RadioGroup } from '@bareframe/react';

export default function Example() {
  return (
    <form>
      <RadioGroup name="size" aria-label="Size" options={[{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }, { value: 'l', label: 'Large' }]} defaultValue="m" />
    </form>
  );
}
