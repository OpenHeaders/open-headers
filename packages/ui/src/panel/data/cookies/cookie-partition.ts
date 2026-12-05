/**
 * Where the browser keeps a partitioned cookie. A partition key is two
 * facts: the top-level site the cookie is kept under, and whether a
 * frame of another site sits between that page and the cookie's own
 * frame. The second is absent where the browser, or an older peer, does
 * not say it — `false` is a value, so it is carried by presence, never
 * by truthiness.
 */

export interface CookiePartition {
  /** The top-level site; absent on an unpartitioned cookie. */
  partitionKey?: string;
  /** The key's second fact; absent where it was not said. */
  partitionCrossSite?: boolean;
}

/** The partition facts of a cookie shape, to spread into another — each
 *  only where it was said. */
export function cookiePartitionOf(c: CookiePartition): CookiePartition {
  if (!c.partitionKey) return {};
  return {
    partitionKey: c.partitionKey,
    ...(c.partitionCrossSite !== undefined ? { partitionCrossSite: c.partitionCrossSite } : {}),
  };
}

/**
 * A partition as one identity string: empty for an unpartitioned cookie,
 * the site for a key that says the site alone, the site and the second
 * fact for a whole key. A site holds no space, so the space separates.
 */
export function cookiePartitionIdentity(c: CookiePartition): string {
  if (!c.partitionKey) return '';
  return c.partitionCrossSite === undefined ? c.partitionKey : `${c.partitionKey} ${c.partitionCrossSite}`;
}
