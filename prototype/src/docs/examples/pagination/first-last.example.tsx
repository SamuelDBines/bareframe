import { useState } from 'react';
import { Pagination } from '@bareframe/react';

export default function Example() {
  const [page, setPage] = useState(3);
  return <Pagination aria-label="Invoice pages" page={page} total={3} onPageChange={setPage} />;
}
