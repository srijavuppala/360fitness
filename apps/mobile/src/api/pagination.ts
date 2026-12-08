/**
 * Paging, shared by the server client, the demo and the screens.
 * A page is a slice of a list plus the cursor that fetches the next slice;
 * nextCursor is null on the last page. The server uses the same shape.
 */
export type Page<T> = { items: T[]; nextCursor: string | null };
export type PageRequest = { limit?: number; cursor?: string | null };

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** The query string for a page request, e.g. "?limit=20&cursor=abc". */
export function pageQuery(
  req: PageRequest = {},
  extra: Record<string, string | undefined> = {},
): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(extra))
    if (v !== undefined) params.set(k, v);
  if (req.limit !== undefined) params.set("limit", String(req.limit));
  if (req.cursor) params.set("cursor", req.cursor);
  const q = params.toString();
  return q ? `?${q}` : "";
}

/**
 * Pages a list held in memory the way the server pages its tables: newest
 * first by `keyOf`, and the cursor is the last key shown, so an item added
 * while someone scrolls never repeats or pushes another one off the list.
 */
export function paginate<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
  req: PageRequest = {},
): Page<T> {
  const limit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.trunc(req.limit ?? DEFAULT_PAGE_SIZE)),
  );
  const sorted = [...items].sort((a, b) => {
    const ka = keyOf(a);
    const kb = keyOf(b);
    return ka < kb ? 1 : ka > kb ? -1 : 0;
  });
  const after = req.cursor
    ? sorted.filter((item) => keyOf(item) < (req.cursor as string))
    : sorted;
  const slice = after.slice(0, limit);
  const more = after.length > limit;
  return {
    items: slice,
    nextCursor: more ? keyOf(slice[slice.length - 1]) : null,
  };
}

/**
 * For a list already on the device (like food search): the first `count`
 * items and how many are left, so a screen can offer "Show more".
 */
export function firstOf<T>(items: readonly T[], count: number) {
  const shown = items.slice(0, Math.max(0, count));
  return { shown, remaining: items.length - shown.length };
}

/**
 * Adds the next page to a list already shown, skipping anything already
 * there, so a row never shows twice if the list changed between pages.
 */
export function appendPage<T extends { id: string }>(
  shown: readonly T[],
  page: readonly T[],
): T[] {
  const seen = new Set(shown.map((item) => item.id));
  return [...shown, ...page.filter((item) => !seen.has(item.id))];
}
