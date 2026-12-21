import { DropdownMenu } from '@bareframe/react';

export default function Example() {
  return (
    <DropdownMenu
      label="Export"
      items={[
        { id: 'png', label: 'PNG' },
        { id: 'pdf', label: 'PDF' },
        { id: 'figma', label: 'Figma (Pro plan)', disabled: true },
      ]}
    />
  );
}
