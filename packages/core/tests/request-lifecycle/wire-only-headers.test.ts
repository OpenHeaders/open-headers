import { describe, expect, it } from 'vitest';

import { wireOnlyHeaderNames } from '../../src/request-lifecycle';

describe('wireOnlyHeaderNames', () => {
  it('names, in lower case and in the wire’s order, the headers the earlier reading does not hold', () => {
    const wire = ['Accept', 'Cache-Control', 'Content-Type', 'Host', 'Pragma'];
    expect(wireOnlyHeaderNames(wire, ['Content-Type'])).toEqual(['accept', 'cache-control', 'host', 'pragma']);
  });

  it('holds a name against the earlier reading whatever its case: a wire in HTTP/2 writes every name in lower case', () => {
    expect(wireOnlyHeaderNames(['content-type', 'x-app', 'cache-control'], ['Content-Type', 'X-App'])).toEqual([
      'cache-control',
    ]);
  });

  it('names a header the wire holds more than once a single time', () => {
    expect(wireOnlyHeaderNames(['Cookie', 'cookie', 'X-App'], ['X-App'])).toEqual(['cookie']);
  });

  it('names none where the earlier reading holds every header of the wire', () => {
    expect(wireOnlyHeaderNames(['Cache-Control', 'X-App'], ['x-app', 'cache-control', 'x-never-sent'])).toEqual([]);
  });

  it('names every header of the wire where the earlier reading holds none', () => {
    expect(wireOnlyHeaderNames(['Host', 'Accept'], [])).toEqual(['host', 'accept']);
  });
});
