/**
 * Which of two listeners on one webRequest event speaks for a request.
 *
 * The plain listener stands for the worker's whole life. The opt-in
 * listener (`extraHeaders`) stands beside it only while its headers are
 * wanted, and while it does the browser delivers every request to both:
 * the same `requestId` and `timeStamp`, one after the other. This switch
 * lets exactly one of each such pair through.
 *
 * The first of a pair to arrive is judged by who speaks at that moment;
 * the second always gets the opposite verdict, whatever was asked in
 * between. So a rise or a fall that lands between the two loses nothing
 * and passes nothing twice.
 *
 * Deliveries reach the worker in the order the browser sent them. A
 * request sent before the opt-in listener was live comes to the plain one
 * alone, so after a rise the plain listener goes on speaking until the
 * opt-in one delivers for the first time. And the opt-in listener is not
 * to be removed while a request whose plain delivery was dropped still
 * waits for its opt-in one: {@link HeaderOptInSwitch.isRetired} says when
 * none does.
 */

/** Backstop on deliveries whose twin never came; the oldest is forgotten. */
const MAX_AWAITED_TWINS = 1024;

type Speaker =
  /** No opt-in listener stands. */
  | 'plain'
  /** The opt-in listener stands and is not listened to. */
  | 'retired'
  /** The opt-in listener is wanted and has not delivered yet. */
  | 'rising'
  /** The opt-in listener speaks. */
  | 'opt-in';

/** Which listener the first delivery of a pair came to and what became of it, kept until its twin arrives. */
type FirstOfPair = 'plain-passed' | 'plain-dropped' | 'opt-in-passed' | 'opt-in-dropped';

export class HeaderOptInSwitch {
  private speaker: Speaker = 'plain';
  /** Whether the opt-in listener has delivered since it was registered. */
  private isLive = false;
  /** First deliveries of a pair, oldest first, until their twin arrives. */
  private readonly awaited = new Map<string, FirstOfPair>();
  /** How many of them are plain deliveries that were dropped: their opt-in twin is still to pass. */
  private owedByOptIn = 0;

  /** The opt-in listener was just registered. */
  pairAdded(): void {
    this.speaker = 'rising';
    this.isLive = false;
  }

  /** The opt-in listener was just removed: a plain delivery whose twin came to it is still on its way. */
  pairRemoved(): void {
    this.speaker = 'plain';
    this.isLive = false;
    for (const [key, first] of this.awaited) {
      if (first === 'plain-passed' || first === 'plain-dropped') this.takeFirst(key);
    }
  }

  /** The opt-in headers are wanted again while the listener still stands. */
  rise(): void {
    if (this.speaker === 'retired') this.speaker = this.isLive ? 'opt-in' : 'rising';
  }

  /** The opt-in headers are no longer wanted. */
  fall(): void {
    if (this.speaker === 'rising' || this.speaker === 'opt-in') this.speaker = 'retired';
  }

  /** Whether the opt-in listener can be removed without losing a request. */
  get isRetired(): boolean {
    return this.speaker === 'retired' && this.owedByOptIn === 0;
  }

  /** Whether a delivery to the plain listener passes. */
  admitPlain(key: string): boolean {
    const first = this.takeFirst(key);
    if (first !== undefined) return first !== 'opt-in-passed';
    if (this.speaker === 'plain') return true;
    const passes = this.speaker !== 'opt-in';
    this.awaitTwin(key, passes ? 'plain-passed' : 'plain-dropped');
    return passes;
  }

  /** Whether a delivery to the opt-in listener passes. */
  admitOptIn(key: string): boolean {
    if (this.speaker === 'plain') return false;
    if (!this.isLive) {
      this.isLive = true;
      this.forgetSentBeforeLive(key);
    }
    if (this.speaker === 'rising') this.speaker = 'opt-in';
    this.forgetOwedBefore(key);
    const first = this.takeFirst(key);
    if (first !== undefined) return first !== 'plain-passed';
    const passes = this.speaker === 'opt-in';
    this.awaitTwin(key, passes ? 'opt-in-passed' : 'opt-in-dropped');
    return passes;
  }

  private takeFirst(key: string): FirstOfPair | undefined {
    const first = this.awaited.get(key);
    if (first === undefined) return undefined;
    this.awaited.delete(key);
    if (first === 'plain-dropped') this.owedByOptIn--;
    return first;
  }

  private awaitTwin(key: string, first: FirstOfPair): void {
    this.awaited.set(key, first);
    if (first === 'plain-dropped') this.owedByOptIn++;
    if (this.awaited.size <= MAX_AWAITED_TWINS) return;
    const oldest = this.awaited.keys().next().value;
    if (oldest !== undefined) this.takeFirst(oldest);
  }

  /** What came before the opt-in listener's first delivery, this request's own twin apart, has no twin to wait for. */
  private forgetSentBeforeLive(key: string): void {
    for (const awaitedKey of this.awaited.keys()) {
      if (awaitedKey !== key) this.takeFirst(awaitedKey);
    }
  }

  /** The opt-in listener delivers in order: a dropped plain delivery older than this request's will get no twin now. */
  private forgetOwedBefore(key: string): void {
    for (const [awaitedKey, first] of this.awaited) {
      if (awaitedKey === key) return;
      if (first === 'plain-dropped') this.takeFirst(awaitedKey);
    }
  }
}
