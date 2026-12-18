import { describe, expect, it } from 'vitest';
import {
  HeaderOptInController,
  type HeaderOptInRegistrar,
} from '@/background/correlator-host/header-opt-in-controller';
import { HeaderOptInDemand } from '@/background/correlator-host/header-opt-in-demand';
import type { HeaderOptInLedger } from '@/background/correlator-host/header-opt-in-ledger';

/** The six listeners a worker registers at its start stand before anything here. */
const START_SET = 6;

interface FakeRegistrar extends HeaderOptInRegistrar {
  readonly log: string[];
  /** The browser answers the calls made so far, or the one at `index` alone. */
  answer(index?: number): Promise<void>;
  /** The browser fails the calls made so far. */
  refuse(): Promise<void>;
}

function makeRegistrar(): FakeRegistrar {
  const log: string[] = [];
  const asked: Array<{ answer: () => void; refuse: () => void }> = [];
  let registrations = START_SET;
  const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    log,
    answer(index) {
      for (const call of index === undefined ? asked : asked.slice(index, index + 1)) call.answer();
      return settled();
    },
    refuse() {
      for (const call of asked) call.refuse();
      return settled();
    },
    whenTaken() {
      return new Promise<void>((resolve, reject) => {
        asked.push({ answer: resolve, refuse: () => reject(new Error('no answer')) });
      });
    },
    get registrations() {
      return registrations;
    },
    addPair() {
      log.push(`pair at ${registrations + 1}`);
      registrations += 2;
    },
    removePair() {
      log.push('pair removed');
    },
    skip() {
      registrations += 1;
      log.push(`skipped ${registrations}`);
    },
  };
}

function makeLedger(left?: number): HeaderOptInLedger & { standing: number | undefined } {
  const ledger = {
    standing: left,
    read: async () => left,
    record(position: number) {
      ledger.standing = position;
    },
    clear() {
      ledger.standing = undefined;
    },
  };
  return ledger;
}

function makeController(left?: number) {
  const registrar = makeRegistrar();
  const ledger = makeLedger(left);
  const demand = new HeaderOptInDemand();
  const controller = new HeaderOptInController({ registrar, ledger, demand });
  return { registrar, ledger, demand, controller };
}

/** One request from its start to its end, each header event delivered to both listeners, the plain one first. */
function deliverRequest(controller: HeaderOptInController, requestId: string, pairStands: boolean): string[] {
  const passed: string[] = [];
  controller.requestStarted(requestId, 1_700_000_000_000);
  for (const event of ['sendHeaders', 'headersReceived'] as const) {
    for (const listener of pairStands ? (['plain', 'opt-in'] as const) : (['plain'] as const)) {
      if (controller.admit(event, listener, requestId, 1_700_000_000_001)) passed.push(`${event} ${listener}`);
    }
  }
  controller.requestEnded(requestId);
  return passed;
}

const BY_THE_PLAIN_LISTENER = ['sendHeaders plain', 'headersReceived plain'];
const BY_THE_OPT_IN_LISTENER = ['sendHeaders opt-in', 'headersReceived opt-in'];

async function isSettled(promise: Promise<void>): Promise<boolean> {
  let settled = false;
  void promise.then(() => {
    settled = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return settled;
}

describe('HeaderOptInController', () => {
  it('registers nothing while nobody wants the headers', async () => {
    const { registrar, ledger, controller } = makeController();
    await controller.ready;
    expect(registrar.log).toEqual([]);
    expect(ledger.standing).toBeUndefined();
    expect(deliverRequest(controller, '1', false)).toEqual(BY_THE_PLAIN_LISTENER);
  });

  it('writes down the place of the pair and registers it when the headers are wanted', async () => {
    const { registrar, ledger, demand, controller } = makeController();
    await controller.ready;
    demand.hold('a Network list');
    expect(registrar.log).toEqual(['pair at 7']);
    expect(ledger.standing).toBe(7);
  });

  it('lets the opt-in listener speak for the requests that start once the browser has answered', async () => {
    const { registrar, demand, controller } = makeController();
    await controller.ready;
    demand.hold('a Network list');
    expect(deliverRequest(controller, '1', true)).toEqual(BY_THE_PLAIN_LISTENER);
    await registrar.answer();
    expect(deliverRequest(controller, '2', true)).toEqual(BY_THE_OPT_IN_LISTENER);
    expect(deliverRequest(controller, '3', true)).toEqual(BY_THE_OPT_IN_LISTENER);
  });

  it('says a hold is in force only once the browser has answered', async () => {
    const { registrar, demand, controller } = makeController();
    demand.hold('one of our own sends');
    const inForce = controller.whenInForce();
    expect(await isSettled(inForce)).toBe(false);
    await registrar.answer();
    expect(await isSettled(inForce)).toBe(true);
    expect(deliverRequest(controller, '1', true)).toEqual(BY_THE_OPT_IN_LISTENER);
  });

  it('says so at once for a hold taken while the pair is in force', async () => {
    const { registrar, demand, controller } = makeController();
    await controller.ready;
    demand.hold('a Network list');
    await registrar.answer();
    demand.hold('one of our own sends');
    expect(await isSettled(controller.whenInForce())).toBe(true);
    expect(registrar.log).toEqual(['pair at 7']);
  });

  it('has nothing to wait for while nobody holds', async () => {
    const { controller } = makeController();
    expect(await isSettled(controller.whenInForce())).toBe(true);
  });

  it('leaves the plain listeners speaking when the browser does not answer, and keeps nobody waiting', async () => {
    const { registrar, demand, controller } = makeController();
    await controller.ready;
    const release = demand.hold('one of our own sends');
    const inForce = controller.whenInForce();
    await registrar.refuse();
    expect(await isSettled(inForce)).toBe(true);
    expect(deliverRequest(controller, '1', true)).toEqual(BY_THE_PLAIN_LISTENER);
    release();
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
  });

  it('a hold taken before the ledger is read is met once it is', async () => {
    const { registrar, demand, controller } = makeController();
    demand.hold('a Network list');
    expect(registrar.log).toEqual([]);
    await controller.ready;
    expect(registrar.log).toEqual(['pair at 7']);
  });

  it('removes the pair as soon as the headers are no longer wanted', async () => {
    const { registrar, ledger, demand, controller } = makeController();
    await controller.ready;
    const release = demand.hold('a Network list');
    await registrar.answer();
    expect(deliverRequest(controller, '1', true)).toEqual(BY_THE_OPT_IN_LISTENER);
    release();
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
    expect(ledger.standing).toBeUndefined();
    expect(deliverRequest(controller, '2', false)).toEqual(BY_THE_PLAIN_LISTENER);
  });

  it('removes the pair while a request it spoke for is still in flight, and the plain listener speaks for the rest of it', async () => {
    const { registrar, demand, controller } = makeController();
    await controller.ready;
    const release = demand.hold('one of our own sends');
    await registrar.answer();
    controller.requestStarted('a stream', 1_700_000_000_000);
    expect(controller.admit('sendHeaders', 'plain', 'a stream', 1_700_000_000_001)).toBe(false);
    expect(controller.admit('sendHeaders', 'opt-in', 'a stream', 1_700_000_000_001)).toBe(true);
    release();
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
    expect(controller.admit('headersReceived', 'plain', 'a stream', 1_700_000_000_002)).toBe(true);
  });

  it('keeps the pair while an event is half-way between its two listeners', async () => {
    const { registrar, ledger, demand, controller } = makeController();
    await controller.ready;
    const release = demand.hold('a Network list');
    await registrar.answer();
    controller.requestStarted('2', 1_700_000_000_000);
    expect(controller.admit('sendHeaders', 'plain', '2', 1_700_000_000_001)).toBe(false);
    release();
    expect(registrar.log).toEqual(['pair at 7']);
    expect(ledger.standing).toBe(7);
    expect(controller.admit('sendHeaders', 'opt-in', '2', 1_700_000_000_001)).toBe(true);
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
    expect(ledger.standing).toBeUndefined();
  });

  it('gives up a twin that did not come with the next delivery, and removes the pair', async () => {
    const { registrar, demand, controller } = makeController();
    await controller.ready;
    const release = demand.hold('a Network list');
    await registrar.answer();
    controller.requestStarted('2', 1_700_000_000_000);
    expect(controller.admit('sendHeaders', 'plain', '2', 1_700_000_000_001)).toBe(false);
    release();
    expect(registrar.log).toEqual(['pair at 7']);
    controller.requestStarted('3', 1_700_000_000_002);
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
  });

  it('keeps the pair when the headers are wanted again before it is removed, with no new answer', async () => {
    const { registrar, ledger, demand, controller } = makeController();
    await controller.ready;
    const release = demand.hold('a Network list');
    await registrar.answer();
    controller.requestStarted('2', 1_700_000_000_000);
    expect(controller.admit('sendHeaders', 'plain', '2', 1_700_000_000_001)).toBe(false);
    release();
    demand.hold('one of our own sends');
    expect(controller.admit('sendHeaders', 'opt-in', '2', 1_700_000_000_001)).toBe(true);
    expect(deliverRequest(controller, '3', true)).toEqual(BY_THE_OPT_IN_LISTENER);
    expect(registrar.log).toEqual(['pair at 7']);
    expect(ledger.standing).toBe(7);
  });

  it('is not put in force by the answer for a pair it has removed since', async () => {
    const { registrar, demand, controller } = makeController();
    await controller.ready;
    demand.hold('one of our own sends')();
    demand.hold('a Network list');
    expect(registrar.log).toEqual(['pair at 7', 'pair removed', 'pair at 9']);
    await registrar.answer(0);
    expect(deliverRequest(controller, '1', true)).toEqual(BY_THE_PLAIN_LISTENER);
    await registrar.answer(1);
    expect(deliverRequest(controller, '2', true)).toEqual(BY_THE_OPT_IN_LISTENER);
  });

  it('registers the pair at the next place when the headers are wanted after it was removed', async () => {
    const { registrar, ledger, demand, controller } = makeController();
    await controller.ready;
    demand.hold('a Network list')();
    demand.hold('a Network list');
    expect(registrar.log).toEqual(['pair at 7', 'pair removed', 'pair at 9']);
    expect(ledger.standing).toBe(9);
  });

  it('takes over the pair a stopped worker left though nobody wants it yet, and keeps it for its start', async () => {
    const { registrar, ledger, demand, controller } = makeController(7);
    await controller.ready;
    expect(registrar.log).toEqual(['pair at 7']);
    expect(ledger.standing).toBe(7);
    expect(demand.holders).toEqual(['what the worker before left']);
  });

  it('waits for the browser to answer for a pair it took over as for any other', async () => {
    const { registrar, demand, controller } = makeController(7);
    await controller.ready;
    demand.hold('a Network list');
    expect(deliverRequest(controller, '1', true)).toEqual(BY_THE_PLAIN_LISTENER);
    await registrar.answer();
    expect(deliverRequest(controller, '2', true)).toEqual(BY_THE_OPT_IN_LISTENER);
  });

  it('gives back what it took over when its start is over and nobody holds it', async () => {
    const { registrar, ledger, demand, controller } = makeController(7);
    await controller.ready;
    controller.startIsOver();
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
    expect(ledger.standing).toBeUndefined();
    expect(demand.isHeld).toBe(false);
  });

  it('keeps what it took over, at its place, for a reader that came back during the start', async () => {
    const { registrar, ledger, demand, controller } = makeController(7);
    await controller.ready;
    demand.hold('a rule that reads Set-Cookie');
    controller.startIsOver();
    expect(registrar.log).toEqual(['pair at 7']);
    expect(ledger.standing).toBe(7);
    expect(demand.holders).toEqual(['a rule that reads Set-Cookie']);
  });

  it('keeps what it took over through a hold that comes and goes during the start', async () => {
    const { registrar, ledger, demand, controller } = makeController(7);
    await controller.ready;
    demand.hold('one of our own sends')();
    expect(registrar.log).toEqual(['pair at 7']);
    expect(ledger.standing).toBe(7);
    controller.startIsOver();
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
  });

  it('removes what a stopped worker left without taking it when the start was over before it was read', async () => {
    const { registrar, ledger, demand, controller } = makeController(7);
    controller.startIsOver();
    await controller.ready;
    expect(registrar.log).toEqual(['skipped 7', 'skipped 8']);
    expect(ledger.standing).toBeUndefined();
    expect(demand.isHeld).toBe(false);
  });

  it('has nothing to give back at the end of a start that found nothing left', async () => {
    const { registrar, ledger, demand, controller } = makeController();
    await controller.ready;
    controller.startIsOver();
    expect(registrar.log).toEqual([]);
    expect(ledger.standing).toBeUndefined();
    expect(demand.isHeld).toBe(false);
  });

  it('takes over the pair a stopped worker left when somebody already wants it', async () => {
    const { registrar, ledger, demand, controller } = makeController(7);
    demand.hold('a Network list');
    await controller.ready;
    expect(registrar.log).toEqual(['pair at 7']);
    expect(ledger.standing).toBe(7);
  });

  it('registers its way to a pair left further on', async () => {
    const unwanted = makeController(11);
    await unwanted.controller.ready;
    expect(unwanted.registrar.log).toEqual(['skipped 7', 'skipped 8', 'skipped 9', 'skipped 10', 'pair at 11']);
    unwanted.controller.startIsOver();
    expect(unwanted.registrar.log.at(-1)).toBe('pair removed');
    expect(unwanted.ledger.standing).toBeUndefined();

    const wanted = makeController(11);
    wanted.demand.hold('a Network list');
    await wanted.controller.ready;
    expect(wanted.registrar.log).toEqual(['skipped 7', 'skipped 8', 'skipped 9', 'skipped 10', 'pair at 11']);
    expect(wanted.ledger.standing).toBe(11);
  });

  it('forgets a place it is already past', async () => {
    const { registrar, ledger, controller } = makeController(4);
    await controller.ready;
    expect(registrar.log).toEqual([]);
    expect(ledger.standing).toBeUndefined();
  });

  it('gives back what it took over when it is disposed of during its start', async () => {
    const { registrar, ledger, demand, controller } = makeController(7);
    await controller.ready;
    controller.dispose();
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
    expect(ledger.standing).toBeUndefined();
    expect(demand.isHeld).toBe(false);
  });

  it('removes a standing pair when it is disposed of', async () => {
    const { registrar, ledger, demand, controller } = makeController();
    await controller.ready;
    demand.hold('a Network list');
    controller.dispose();
    expect(registrar.log).toEqual(['pair at 7', 'pair removed']);
    expect(ledger.standing).toBeUndefined();
  });
});

describe('HeaderOptInDemand', () => {
  it('tells of the first hold taken and of the last one released', () => {
    const demand = new HeaderOptInDemand();
    const told: boolean[] = [];
    demand.onChange(() => told.push(demand.isHeld));
    const first = demand.hold('a Network list');
    const second = demand.hold('one of our own sends');
    expect(demand.holders).toEqual(['a Network list', 'one of our own sends']);
    first();
    first();
    expect(told).toEqual([true]);
    second();
    expect(told).toEqual([true, false]);
    expect(demand.isHeld).toBe(false);
  });
});
