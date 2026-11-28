/** Pure local pagination: callers filter and sort before slicing. */
export function paginate<T>(
  items: T[],
  requestedPage: number,
  pageSize: number,
) {
  const size = Math.max(1, Math.floor(pageSize) || 1);
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(
    totalPages,
    Math.max(1, Math.floor(requestedPage) || 1),
  );
  const offset = (page - 1) * size;
  return {
    items: items.slice(offset, offset + size),
    page,
    totalPages,
    start: items.length ? offset + 1 : 0,
    end: Math.min(offset + size, items.length),
  };
}

/** Keep both endpoints and nearby pages, with at most five page numbers. */
export function paginationPages(
  page: number,
  total: number,
): (number | "gap-start" | "gap-end")[] {
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  if (page <= 3) return [1, 2, 3, 4, "gap-end", total];
  if (page >= total - 2)
    return [1, "gap-start", total - 3, total - 2, total - 1, total];
  return [1, "gap-start", page - 1, page, page + 1, "gap-end", total];
}
