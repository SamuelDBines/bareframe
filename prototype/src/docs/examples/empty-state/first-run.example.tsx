import { EmptyState } from '@bareframe/react';

export default function Example() {
  return <EmptyState title="No projects yet" description="Projects you create or are invited to appear here." actionLabel="New project" onAction={() => {}} />;
}
