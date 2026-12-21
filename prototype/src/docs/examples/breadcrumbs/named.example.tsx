import { Breadcrumbs } from '@bareframe/react';

export default function Example() {
  return (
    <Breadcrumbs
      aria-label="Folder path"
      items={[
        { href: '#', label: 'Drive' },
        { href: '#', label: 'Design' },
        { label: 'Exports' },
      ]}
    />
  );
}
