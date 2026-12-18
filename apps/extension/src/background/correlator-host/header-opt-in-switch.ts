/**
 * Which of two listeners on a webRequest event speaks for a request.
 *
 * The plain listeners stand for the worker's whole life. The opt-in pair
 * (`extraHeaders`, one listener on each event that carries headers)
 * stands beside them only while its headers are wanted. The browser hands
 * every event it dispatches while the pair stands to both listeners of
 * that event: the same `requestId` and `timeStamp`, one right after the
 * other. This switch lets exactly one of the two through.
 *
 * A request is judged once. It becomes the opt-in listener's at an
 * `onBeforeRequest` the worker is handed while the pair is in force: the
 * browser has answered a call made after the pair was registered, so the
 * pair stood when that event was dispatched and stands for every event of
 * the request that follows. From that event on the opt-in listener speaks
 * for it. For what happened to it before, and for every other request,
 * the plain one does: a request in flight when the pair is taken stays
 * the plain listener's until it is redirected, if it is.
 *
 * The verdict lasts as long as the pair. A removed listener is handed
 * nothing more, so with the pair gone the plain listener speaks for every
 * request again, and the pair is not to be removed between the two
 * deliveries of one event: {@link HeaderOptInSwitch.isRetired} says when
 * none is half-way. Deliveries reach the worker in the order the browser
 * dispatched them, so a delivery waits for its twin only until the next
 * delivery of any kind.
 */

/** The two events whose headers the opt-in completes. */
export type HeaderEvent = 'sendHeaders' | 'headersReceived';

/** Which of an event's two listeners a delivery came to. */
export type HeaderListener = 'plain' | 'opt-in';

/** Most requests whose verdict is kept at once; past it the oldest goes back to the plain listener. */
const MAX_REQUESTS_SPOKEN_FOR = 4096;

type Pair =
  /** No opt-in pair is registered. */
  | 'absent'
  /** Registered, and the browser has not yet answered. */
  | 'registered'
  /** The browser holds it: an event dispatched from now on is handed to both listeners. */
  | 'in-force';

export class HeaderOptInSwitch {
  private pair: Pair = 'absent';
  private isWanted = false;
  /** The requests the opt-in listener speaks for, oldest first, each with the time of the event that made it so. */
  private readonly spokenFor = new Map<string, number>();
  /** The delivery whose twin is expected next, if one is. */
  private awaited: string | undefined;

  /** The opt-in pair was just registered, for somebody who wants its headers. */
  pairAdded(): void {
    this.pair = 'registered';
    this.isWanted = true;
  }

  /** The browser answered a call made after the pair was registered. */
  pairInForce(): void {
    if (this.pair === 'registered') this.pair = 'in-force';
  }

  /** The opt-in pair was just removed. */
  pairRemoved(): void {
    this.pair = 'absent';
    this.isWanted = false;
    this.spokenFor.clear();
    this.awaited = undefined;
  }

  /** The opt-in headers are wanted again while the pair still stands. */
  rise(): void {
    if (this.pair !== 'absent') this.isWanted = true;
  }

  /** The opt-in headers are no longer wanted. */
  fall(): void {
    this.isWanted = false;
  }

  /** Whether the opt-in pair can be removed without losing a request or passing one twice. */
  get isRetired(): boolean {
    return this.pair !== 'absent' && !this.isWanted && this.awaited === undefined;
  }

  /** The worker was handed an `onBeforeRequest`: a request starts, or goes on to where it was redirected. */
  requestStarted(requestId: string, timeStamp: number): void {
    this.awaited = undefined;
    if (this.pair !== 'in-force' || !this.isWanted || this.spokenFor.has(requestId)) return;
    this.spokenFor.set(requestId, timeStamp);
    if (this.spokenFor.size <= MAX_REQUESTS_SPOKEN_FOR) return;
    const oldest = this.spokenFor.keys().next().value;
    if (oldest !== undefined) this.spokenFor.delete(oldest);
  }

  /** The request completed or failed: nothing more of it is handed over. */
  requestEnded(requestId: string): void {
    this.awaited = undefined;
    this.spokenFor.delete(requestId);
  }

  /** Whether a delivery of a header event passes. */
  admit(event: HeaderEvent, listener: HeaderListener, requestId: string, timeStamp: number): boolean {
    if (this.pair === 'absent') return listener === 'plain';
    const since = this.spokenFor.get(requestId);
    if (since === undefined || timeStamp < since) {
      this.awaited = undefined;
      return listener === 'plain';
    }
    const delivery = `${event}:${requestId}:${timeStamp}`;
    this.awaited = this.awaited === delivery ? undefined : delivery;
    return listener === 'opt-in';
  }
}
