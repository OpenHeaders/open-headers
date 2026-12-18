/**
 * Takes the `extraHeaders` opt-in while it is wanted and gives it back
 * when it is not.
 *
 * The opt-in is a pair of listeners, one on each event that carries
 * headers, registered beside the plain listeners that stand for the
 * worker's whole life. This controller decides when the pair stands;
 * {@link HeaderOptInSwitch} decides, per event, which listener speaks.
 *
 * The pair is removed once no request still waits for its opt-in
 * delivery, and a worker that stops while it holds the pair leaves it
 * standing in the browser. The next worker starts here: it reads where
 * the pair was left, registers its way to that place and takes the pair
 * over, whoever wants it or nobody. It keeps it for its own start: a
 * reader that held it in the worker before (a rule, a watch) is back only
 * once its own state is read, and a pair removed before that would be
 * registered again further on, at a place every later worker has to
 * register its way to. When the start is over the pair is given back
 * unless a reader holds it by then.
 */

import type { HeaderOptInDemand, ReleaseHold } from './header-opt-in-demand';
import type { HeaderOptInLedger } from './header-opt-in-ledger';
import { HeaderOptInSwitch } from './header-opt-in-switch';

/** The two events whose headers the opt-in completes. */
export type HeaderEvent = 'sendHeaders' | 'headersReceived';

/** Which of an event's two listeners a delivery came to. */
export type HeaderListener = 'plain' | 'opt-in';

/** The webRequest registrations of this worker, as the one module that makes them sees them. */
export interface HeaderOptInRegistrar {
  /** How many it has made in this worker's life, removed ones included. */
  readonly registrations: number;
  /** Register the two opt-in listeners, always in the same order. */
  addPair(): void;
  removePair(): void;
  /** Make one registration and remove it. */
  skip(): void;
}

export interface HeaderOptInControllerDeps {
  readonly registrar: HeaderOptInRegistrar;
  readonly ledger: HeaderOptInLedger;
  readonly demand: HeaderOptInDemand;
}

/** The controller's own hold on what it took over, for a log line. */
const LEFT_BY_THE_WORKER_BEFORE = 'what the worker before left';

export class HeaderOptInController {
  /** Settles once what the worker before this one left is dealt with and the first demand is met. */
  readonly ready: Promise<void>;

  private readonly switches: Record<HeaderEvent, HeaderOptInSwitch> = {
    sendHeaders: new HeaderOptInSwitch(),
    headersReceived: new HeaderOptInSwitch(),
  };
  private readonly stopFollowingDemand: () => void;
  private pairStands = false;
  private isReady = false;
  private isStartOver = false;
  /** Gives back what was taken over from the worker before, while this worker's start lasts. */
  private releaseLeft: ReleaseHold | undefined;

  constructor(private readonly deps: HeaderOptInControllerDeps) {
    this.stopFollowingDemand = deps.demand.onChange(() => this.follow());
    this.ready = deps.ledger.read().then((standing) => {
      if (standing !== undefined) this.reach(standing);
      this.isReady = true;
      this.follow();
    });
  }

  /** Whether a delivery passes on to the pipeline. Every delivery of the two events is asked. */
  admit(event: HeaderEvent, listener: HeaderListener, requestId: string, timeStamp: number): boolean {
    const key = `${requestId}:${timeStamp}`;
    const passes = listener === 'plain' ? this.switches[event].admitPlain(key) : this.switches[event].admitOptIn(key);
    this.removePairIfRetired();
    return passes;
  }

  /**
   * The worker's start is over: every reader that outlives a worker has
   * had its chance to hold again. What was taken over from the worker
   * before goes the way of any pair nobody holds.
   */
  startIsOver(): void {
    this.isStartOver = true;
    this.releaseLeft?.();
    this.releaseLeft = undefined;
  }

  dispose(): void {
    this.stopFollowingDemand();
    this.releaseLeft?.();
    this.releaseLeft = undefined;
    if (!this.pairStands) return;
    this.removePair();
    this.deps.ledger.clear();
  }

  /**
   * Deal with the pair a stopped worker left at `standing` and the place
   * after it. A registration replaces the one the worker before made at
   * the same place, so the places before it are passed over and the
   * pair's own two are left for {@link follow} to take: held by this
   * controller itself while the worker's start lasts. Read after the
   * start, a pair nobody holds has its two places passed over as well.
   */
  private reach(standing: number): void {
    const { registrar, ledger, demand } = this.deps;
    if (registrar.registrations >= standing) {
      ledger.clear();
      return;
    }
    while (registrar.registrations < standing - 1) registrar.skip();
    if (!this.isStartOver) this.releaseLeft = demand.hold(LEFT_BY_THE_WORKER_BEFORE);
    if (demand.isHeld) return;
    registrar.skip();
    registrar.skip();
    ledger.clear();
  }

  private follow(): void {
    if (!this.isReady) return;
    if (!this.deps.demand.isHeld) {
      for (const eventSwitch of Object.values(this.switches)) eventSwitch.fall();
      this.removePairIfRetired();
      return;
    }
    if (this.pairStands) {
      for (const eventSwitch of Object.values(this.switches)) eventSwitch.rise();
      return;
    }
    const { registrar, ledger } = this.deps;
    ledger.record(registrar.registrations + 1);
    registrar.addPair();
    this.pairStands = true;
    for (const eventSwitch of Object.values(this.switches)) eventSwitch.pairAdded();
  }

  private removePairIfRetired(): void {
    if (!this.pairStands || this.deps.demand.isHeld) return;
    if (!Object.values(this.switches).every((eventSwitch) => eventSwitch.isRetired)) return;
    this.removePair();
    this.deps.ledger.clear();
  }

  private removePair(): void {
    this.deps.registrar.removePair();
    this.pairStands = false;
    for (const eventSwitch of Object.values(this.switches)) eventSwitch.pairRemoved();
  }
}
