import { describe, expect, it } from 'vitest';
import { HeaderOptInSwitch } from '@/background/correlator-host/header-opt-in-switch';

type Delivery = readonly [listener: 'plain' | 'opt-in', key: string];

function admit(eventSwitch: HeaderOptInSwitch, [listener, key]: Delivery): boolean {
  return listener === 'plain' ? eventSwitch.admitPlain(key) : eventSwitch.admitOptIn(key);
}

function passed(eventSwitch: HeaderOptInSwitch, deliveries: readonly Delivery[]): string[] {
  return deliveries.filter((delivery) => admit(eventSwitch, delivery)).map(([listener, key]) => `${listener} ${key}`);
}

function standing(): HeaderOptInSwitch {
  const eventSwitch = new HeaderOptInSwitch();
  eventSwitch.pairAdded();
  eventSwitch.admitOptIn('proof');
  return eventSwitch;
}

describe('HeaderOptInSwitch', () => {
  it('passes the plain listener alone while no opt-in listener stands', () => {
    const eventSwitch = new HeaderOptInSwitch();
    expect(
      passed(eventSwitch, [
        ['plain', 'a'],
        ['opt-in', 'a'],
        ['plain', 'b'],
      ]),
    ).toEqual(['plain a', 'plain b']);
  });

  it('passes the opt-in listener alone once it has delivered', () => {
    const eventSwitch = standing();
    expect(
      passed(eventSwitch, [
        ['plain', 'a'],
        ['opt-in', 'a'],
        ['opt-in', 'b'],
        ['plain', 'b'],
      ]),
    ).toEqual(['opt-in a', 'opt-in b']);
  });

  it('keeps the requests sent to the plain listener alone before the opt-in one was live', () => {
    const eventSwitch = new HeaderOptInSwitch();
    eventSwitch.pairAdded();
    const deliveries: Delivery[] = [
      ['plain', 'a'],
      ['plain', 'b'],
      ['opt-in', 'b'],
      ['plain', 'c'],
      ['opt-in', 'c'],
    ];
    expect(passed(eventSwitch, deliveries)).toEqual(['plain a', 'plain b', 'opt-in c']);
  });

  it('takes the opt-in delivery when it is the first of a pair to arrive after a rise', () => {
    const eventSwitch = new HeaderOptInSwitch();
    eventSwitch.pairAdded();
    expect(
      passed(eventSwitch, [
        ['opt-in', 'a'],
        ['plain', 'a'],
        ['opt-in', 'b'],
      ]),
    ).toEqual(['opt-in a', 'opt-in b']);
  });

  it('keeps a request whose plain delivery was dropped just before a fall', () => {
    const eventSwitch = standing();
    expect(admit(eventSwitch, ['plain', 'a'])).toBe(false);
    eventSwitch.fall();
    expect(
      passed(eventSwitch, [
        ['opt-in', 'a'],
        ['plain', 'b'],
        ['opt-in', 'b'],
        ['plain', 'c'],
      ]),
    ).toEqual(['opt-in a', 'plain b', 'plain c']);
    expect(eventSwitch.isRetired).toBe(true);
  });

  it('is not retired while a dropped plain delivery still waits for its opt-in twin', () => {
    const eventSwitch = standing();
    expect(admit(eventSwitch, ['plain', 'a'])).toBe(false);
    eventSwitch.fall();
    expect(eventSwitch.isRetired).toBe(false);
    expect(admit(eventSwitch, ['opt-in', 'a'])).toBe(true);
    expect(eventSwitch.isRetired).toBe(true);
  });

  it('passes a request once when the fall lands between its two deliveries, the opt-in one first', () => {
    const eventSwitch = standing();
    expect(admit(eventSwitch, ['opt-in', 'a'])).toBe(true);
    eventSwitch.fall();
    expect(admit(eventSwitch, ['plain', 'a'])).toBe(false);
    expect(eventSwitch.isRetired).toBe(true);
  });

  it('stops waiting for a twin the opt-in listener has passed by', () => {
    const eventSwitch = standing();
    expect(admit(eventSwitch, ['plain', 'a'])).toBe(false);
    eventSwitch.fall();
    expect(admit(eventSwitch, ['opt-in', 'b'])).toBe(false);
    expect(eventSwitch.isRetired).toBe(true);
    expect(admit(eventSwitch, ['plain', 'b'])).toBe(true);
  });

  it('passes a request once when the headers are wanted again between its two deliveries', () => {
    const eventSwitch = standing();
    eventSwitch.fall();
    expect(admit(eventSwitch, ['opt-in', 'a'])).toBe(false);
    eventSwitch.rise();
    expect(
      passed(eventSwitch, [
        ['plain', 'a'],
        ['plain', 'b'],
        ['opt-in', 'b'],
        ['opt-in', 'c'],
        ['plain', 'c'],
      ]),
    ).toEqual(['plain a', 'opt-in b', 'opt-in c']);
  });

  it('passes a request once when the headers are wanted again while the listener stands retired', () => {
    const eventSwitch = standing();
    eventSwitch.fall();
    expect(
      passed(eventSwitch, [
        ['plain', 'a'],
        ['opt-in', 'a'],
        ['plain', 'b'],
      ]),
    ).toEqual(['plain a', 'plain b']);
    eventSwitch.rise();
    expect(
      passed(eventSwitch, [
        ['opt-in', 'b'],
        ['plain', 'c'],
        ['opt-in', 'c'],
      ]),
    ).toEqual(['opt-in c']);
  });

  it('goes back to the plain listener alone when the pair is removed', () => {
    const eventSwitch = standing();
    eventSwitch.fall();
    admit(eventSwitch, ['plain', 'a']);
    eventSwitch.pairRemoved();
    expect(eventSwitch.isRetired).toBe(false);
    expect(
      passed(eventSwitch, [
        ['plain', 'b'],
        ['plain', 'c'],
      ]),
    ).toEqual(['plain b', 'plain c']);
  });

  it('drops the plain delivery still on its way when the pair is removed after its twin passed', () => {
    const eventSwitch = standing();
    expect(admit(eventSwitch, ['opt-in', 'a'])).toBe(true);
    eventSwitch.fall();
    expect(eventSwitch.isRetired).toBe(true);
    eventSwitch.pairRemoved();
    expect(
      passed(eventSwitch, [
        ['plain', 'a'],
        ['plain', 'b'],
      ]),
    ).toEqual(['plain b']);
  });

  it('passes every request exactly once, whatever the order of a pair and wherever the headers are wanted or not', () => {
    let seed = 20261218;
    const random = (below: number): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % below;
    };
    for (let run = 0; run < 3000; run++) {
      const requests = 4 + random(12);
      const liveFrom = random(requests);
      const deliveries: Delivery[] = [];
      for (let request = 0; request < requests; request++) {
        const key = `r${request}`;
        const pair: Delivery[] =
          random(2) === 0
            ? [
                ['plain', key],
                ['opt-in', key],
              ]
            : [
                ['opt-in', key],
                ['plain', key],
              ];
        deliveries.push(...(request < liveFrom ? pair.filter(([listener]) => listener === 'plain') : pair));
      }
      const eventSwitch = new HeaderOptInSwitch();
      eventSwitch.pairAdded();
      let wanted = true;
      let pairStands = true;
      const counts = new Map<string, number>();
      const removePairIfRetired = (): void => {
        if (!pairStands || wanted || !eventSwitch.isRetired) return;
        eventSwitch.pairRemoved();
        pairStands = false;
      };
      for (const delivery of deliveries) {
        if (pairStands && random(5) === 0) {
          wanted = !wanted;
          if (wanted) eventSwitch.rise();
          else eventSwitch.fall();
          removePairIfRetired();
        }
        if (!pairStands && delivery[0] === 'opt-in') continue;
        if (admit(eventSwitch, delivery)) counts.set(delivery[1], (counts.get(delivery[1]) ?? 0) + 1);
        removePairIfRetired();
      }
      const once = Array.from({ length: requests }, (_, request) => counts.get(`r${request}`) ?? 0);
      expect(once, `run ${run}`).toEqual(new Array(requests).fill(1));
    }
  });
});
