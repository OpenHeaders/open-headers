/**
 * The format a spec file is checked as, told from its text: a top-level
 * `asyncapi` key says AsyncAPI, in JSON or as a line of YAML, plain or
 * quoted; anything else goes to OpenAPI's reader, which says itself
 * what a text is not.
 */

import { describe, expect, it } from 'vitest';
import { toldSpecFormat } from '../../../src/spec-lint/told-format';

describe('toldSpecFormat', () => {
  it('tells AsyncAPI from a line that starts with the key, wherever the line stands', () => {
    expect(toldSpecFormat('asyncapi: 3.0.0\ninfo:\n  title: Notes events\n')).toBe('asyncapi');
    expect(toldSpecFormat('info:\n  title: Notes events\nasyncapi: 3.0.0\n')).toBe('asyncapi');
    expect(toldSpecFormat('# events\r\nasyncapi : "3.0.0"\r\n')).toBe('asyncapi');
  });

  it('takes the key quoted', () => {
    expect(toldSpecFormat('"asyncapi": 3.0.0\n')).toBe('asyncapi');
    expect(toldSpecFormat("'asyncapi': 3.0.0\n")).toBe('asyncapi');
  });

  it('tells AsyncAPI from a JSON document that holds the key at its top', () => {
    expect(toldSpecFormat('{\n  "info": {},\n  "asyncapi": "3.0.0"\n}\n')).toBe('asyncapi');
    expect(toldSpecFormat('  {"asyncapi":"3.0.0"}')).toBe('asyncapi');
  });

  it("hands everything else to OpenAPI's reader", () => {
    expect(toldSpecFormat('openapi: 3.0.3\npaths: {}\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('swagger: "2.0"\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('{"openapi": "3.1.0"}')).toBe('openapi-3.1');
    expect(toldSpecFormat('hello: 1\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('')).toBe('openapi-3.1');
  });

  it('is not told AsyncAPI by the key anywhere but the top', () => {
    expect(toldSpecFormat('openapi: 3.1.0\ninfo:\n  asyncapi: 3.0.0\n')).toBe('openapi-3.1');
    expect(toldSpecFormat('{"info": {"asyncapi": "3.0.0"}}')).toBe('openapi-3.1');
    expect(toldSpecFormat('openapi: 3.1.0\ninfo:\n  description: |\n    asyncapi: 3.0.0\n')).toBe('openapi-3.1');
  });

  it('reads a JSON text that does not read, and a YAML root in flow style, as OpenAPI', () => {
    expect(toldSpecFormat('{"asyncapi": "3.0.0", "info": }')).toBe('openapi-3.1');
    expect(toldSpecFormat('{asyncapi: 3.0.0, info: {title: Notes events}}')).toBe('openapi-3.1');
  });
});
