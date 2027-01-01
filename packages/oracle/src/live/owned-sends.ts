/**
 * Whose send an id names — the one rule the active-send registries
 * share (`request-exec/send-stream.ts`, `grpc-exec/stream-plane.ts`).
 *
 * A send's id is minted by its caller, so it is a name within that
 * caller's own sends and nothing more: on a host that runs sends for
 * several people, two people may name the same id, and neither reaches
 * the other's send by it. An entry is kept under its owner AND its id;
 * a lookup by another owner finds nothing, exactly as for an id nobody
 * registered.
 *
 * The owner is the door's word — the person another host asks for —
 * and never a field of the frame. Absent, it is this host's own person:
 * its window, the extension, a browser tab.
 */

/** The person a send is run for; absent where this host's own person asks. */
export type SendOwner = string | undefined;

export interface OwnedSends<T> {
  /**
   * Keep `entry` as `owner`'s send `sendId`. The same owner naming the
   * id again replaces their entry. Returns the disposer, which removes
   * the entry it registered and no later one.
   */
  register(sendId: string, owner: SendOwner, entry: T): () => void;
  /** `owner`'s send `sendId` — undefined when they have none by that id. */
  get(sendId: string, owner: SendOwner): T | undefined;
}

export function createOwnedSends<T>(): OwnedSends<T> {
  const byOwner = new Map<SendOwner, Map<string, { entry: T }>>();

  return {
    register(sendId, owner, entry) {
      let sends = byOwner.get(owner);
      if (sends === undefined) {
        sends = new Map();
        byOwner.set(owner, sends);
      }
      const kept = { entry };
      sends.set(sendId, kept);
      return () => {
        const own = byOwner.get(owner);
        if (own === undefined || own.get(sendId) !== kept) return;
        own.delete(sendId);
        if (own.size === 0) byOwner.delete(owner);
      };
    },
    get(sendId, owner) {
      return byOwner.get(owner)?.get(sendId)?.entry;
    },
  };
}
