import { RadioGroup } from '@bareframe/react';

const plans = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro, £12 a month' },
  { value: 'team', label: 'Team, £30 a month' },
];

export default function Example() {
  return <RadioGroup aria-label="Plan" options={plans} defaultValue="pro" />;
}
