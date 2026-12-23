import { useState, useEffect, useMemo } from "react";

export function usePagination(items = [], initialPageSize = 10) {
  const safeItems = Array.isArray(items) ? items : [];
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const totalItems = safeItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    setPage((prev) => Math.min(Math.max(1, prev), totalPages));
  }, [totalPages]);

  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return safeItems.slice(start, start + pageSize);
  }, [safeItems, page, pageSize]);

  return {
    page,
    setPage,
    pageSize,
    setPageSize: (nextSize) => {
      setPageSize(nextSize);
      setPage(1);
    },
    totalItems,
    totalPages,
    paginatedItems,
    resetPage: () => setPage(1),
  };
}
