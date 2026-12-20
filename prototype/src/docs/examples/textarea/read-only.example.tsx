import { Textarea } from '@bareframe/react';

export default function Example() {
  return <Textarea aria-label="Webhook payload" rows={3} readOnly defaultValue='{"event":"project.updated","id":"prj_123"}' />;
}
