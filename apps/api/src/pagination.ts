import { z } from "zod";

/**
 * Keyset ("cursor") pagination shared by every list that can grow without
 * limit. A page is `{ items, nextCursor }`; pass `nextCursor` back as
 * `?cursor=` to get the next page, until it comes back null.
 *
 * The cursor is the sort key of the last item on the page, so a page never
 * skips or repeats rows when new ones are added while someone scrolls (an
 * OFFSET would).
 */
export type Page<T> = { items: T[]; nextCursor: string | null };

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const pageQuery = z.object({
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
  cursor: z.string().max(400).optional(),
});

export type PageQuery = z.infer<typeof pageQuery>;

type Key = (string | number)[];

export function encodeCursor(key: Key): string {
  return Buffer.from(JSON.stringify(key)).toString("base64url");
}

/**
 * The sort key inside a cursor, checked against the expected shape. A cursor
 * that was edited or comes from another list is refused with a 400.
 */
export function decodeCursor(cursor: string, shape: ("s" | "n")[]): Key {
  let key: unknown;
  try {
    key = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw badCursor();
  }
  const ok =
    Array.isArray(key) &&
    key.length === shape.length &&
    key.every((part, i) =>
      shape[i] === "s" ? typeof part === "string" : Number.isFinite(part),
    );
  if (!ok) throw badCursor();
  return key as Key;
}

function badCursor() {
  return Object.assign(new Error("Bad cursor"), { status: 400 });
}

/**
 * Turns `limit + 1` rows into a page: the extra row only says there is more.
 * `keyOf` gives the sort key of a row, the same columns the query orders by.
 */
export function toPage<R, T>(
  rows: R[],
  limit: number,
  keyOf: (row: R) => Key,
  map: (row: R) => T,
): Page<T> {
  const more = rows.length > limit;
  const kept = more ? rows.slice(0, limit) : rows;
  return {
    items: kept.map(map),
    nextCursor: more ? encodeCursor(keyOf(kept[kept.length - 1])) : null,
  };
}
