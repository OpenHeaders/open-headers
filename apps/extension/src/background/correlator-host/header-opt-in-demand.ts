/**
 * Who wants the headers only the `extraHeaders` opt-in gives.
 *
 * The opt-in costs every page of every tab for as long as one listener
 * holds it, so it is held only while somebody reads what it brings. Each
 * reader takes a hold and gives it back; the opt-in follows the first
 * hold taken and the last one released.
 */

export type ReleaseHold = () => void;

export class HeaderOptInDemand {
  private readonly holds = new Map<number, string>();
  private readonly listeners = new Set<() => void>();
  private nextHold = 0;

  get isHeld(): boolean {
    return this.holds.size > 0;
  }

  /** Who holds it now, for a log line. */
  get holders(): readonly string[] {
    return [...this.holds.values()];
  }

  /** Take a hold, named for whoever reads the headers. Releasing twice is harmless. */
  hold(holder: string): ReleaseHold {
    const id = ++this.nextHold;
    const wasHeld = this.isHeld;
    this.holds.set(id, holder);
    if (!wasHeld) this.notify();
    return () => {
      if (!this.holds.delete(id)) return;
      if (!this.isHeld) this.notify();
    };
  }

  /** Told when the first hold is taken and when the last is released. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
