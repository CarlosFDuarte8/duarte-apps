import { expect, it } from "vitest";
import { paginate, paginationPages } from "./pagination";

it("slices the supplied order without changing the source and includes the last partial page", () => {
  const items = Array.from({ length: 45 }, (_, index) => index + 1);
  expect(paginate(items, 2, 10)).toMatchObject({
    items: items.slice(10, 20),
    start: 11,
    end: 20,
    page: 2,
    totalPages: 5,
  });
  expect(paginate(items, 5, 10)).toMatchObject({
    items: [41, 42, 43, 44, 45],
    start: 41,
    end: 45,
  });
  expect(items).toHaveLength(45);
});
it("clamps stale pages after filtering, size changes or refreshed records and handles empty lists", () => {
  expect(paginate([1, 2], 9, 10)).toMatchObject({
    items: [1, 2],
    page: 1,
    totalPages: 1,
    start: 1,
    end: 2,
  });
  expect(paginate([], 9, 10)).toEqual({
    items: [],
    page: 1,
    totalPages: 1,
    start: 0,
    end: 0,
  });
  expect(paginate([1, 2], 0, 0)).toMatchObject({ page: 1, items: [1] });
});
it("keeps the current page, both endpoints and unique gaps in larger page ranges", () => {
  for (let page = 1; page <= 20; page++) {
    const pages = paginationPages(page, 20);
    expect(pages).toContain(page);
    expect(pages[0]).toBe(1);
    expect(pages.at(-1)).toBe(20);
    expect(new Set(pages).size).toBe(pages.length);
    expect(pages.length).toBeLessThanOrEqual(7);
  }
  expect(paginationPages(1, 3)).toEqual([1, 2, 3]);
});
