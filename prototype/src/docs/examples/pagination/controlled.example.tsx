import { useState } from 'react';
import { Pagination } from '@bareframe/react';

export default function Example() {
  const [page, setPage] = useState(1);
  return (
    <div>
      <p>Showing results {(page - 1) * 10 + 1} to {page * 10} of 50</p>
      <Pagination aria-label="Results pages" page={page} total={5} onPageChange={setPage} />
    </div>
  );
}
