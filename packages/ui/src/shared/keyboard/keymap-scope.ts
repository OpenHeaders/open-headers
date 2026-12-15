/**
 * Where a surface's bindings are live.
 *
 *   - the page: anywhere on it, and nowhere under a modal dialog;
 *   - a field: while the focus is inside one element — a press is
 *     offered to it ahead of the page.
 */
export type KeymapScope = { kind: 'page' } | { kind: 'field'; element: () => Element | null };

export const PAGE_SCOPE: KeymapScope = { kind: 'page' };
