// Two standard ways to page a list that keeps growing, so no page loads it all:
// - page numbers (offset) for lists people browse and jump around in (?page=3);
// - a cursor (keyset) for logs read newest first (?before=<id of the last row seen>),
//   which stays fast however long the log gets and doesn't skip or repeat rows when new
//   ones arrive between pages.

import { z } from "zod";
import { PAGE_SIZE } from "./config";

/** `?page=` from a URL: anything that isn't a whole number from 1 means page 1. */
export const pageParam = z.coerce.number().int().min(1).catch(1);

/** `?before=` from a URL: an id, or nothing (the newest page). */
export const cursorParam = z.string().min(1).max(64).optional().catch(undefined);

/** Which slice of `total` rows to show: the requested page, kept within the last one. */
export function pageWindow(total: number, requested: number, pageSize = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requested), pageCount);
  return { total, page, pageCount, pageSize, skip: (page - 1) * pageSize };
}

/**
 * For cursor paging: the query asks for `pageSize + 1` rows; the extra one only tells us
 * there's more, and the last row kept is where the next page starts.
 */
export function splitPage<T extends { id: string }>(rows: T[], pageSize = PAGE_SIZE) {
  const items = rows.slice(0, pageSize);
  return { items, next: rows.length > pageSize ? items.at(-1)!.id : null };
}
