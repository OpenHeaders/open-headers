import { describe, expect, it } from 'vitest';
import { OpenApiParseError, openApiSpecOperations, parseOpenApi } from '../../src/import';
import { planSpecRoutes } from '../../src/mock';

const ORDERS_API = `openapi: 3.1.0
info:
  title: Orders API
  version: 1.0.0
servers:
  - url: https://api.openheaders.io/v1
paths:
  /orders:
    get:
      summary: List orders
      responses:
        '200':
          description: OK
          headers:
            X-Total:
              schema:
                type: integer
                example: 2
            X-Trace:
              schema:
                type: string
          content:
            application/json:
              example:
                - id: 42
                  status: open
    post:
      summary: Create order
      responses:
        '201':
          description: Created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'
        '400':
          description: |
            Bad request
            The second line is not part of a name.
          content:
            application/json:
              examples:
                missing:
                  value:
                    error: status is required
                unknown:
                  value:
                    error: status is unknown
  /orders/{id}:
    get:
      summary: Get order
      servers:
        - url: https://orders.openheaders.io/v2
      responses:
        '200':
          description: OK
          content:
            application/xml:
              schema:
                $ref: '#/components/schemas/Order'
        '404':
          description: Not found
    delete:
      summary: Delete order
      responses:
        '204':
          description: Deleted
  /health:
    get:
      responses:
        default:
          description: Any answer
        2XX:
          description: Fine
components:
  schemas:
    Order:
      type: object
      properties:
        id:
          type: integer
        status:
          type: string
          enum: [open, shipped]
        placedAt:
          type: string
          format: date-time
`;

const SWAGGER = JSON.stringify({
  swagger: '2.0',
  info: { title: 'Orders', version: '1' },
  host: 'api.openheaders.io',
  basePath: '/v1',
  produces: ['application/json'],
  paths: {
    '/orders/{id}': {
      get: {
        responses: {
          200: {
            description: 'OK',
            schema: { type: 'object', properties: { id: { type: 'integer' } } },
            examples: { 'application/json': { id: 42 } },
          },
          404: { description: 'Not found', schema: { type: 'object', properties: { error: { type: 'string' } } } },
        },
      },
    },
  },
});

/** Uids in the order they are asked for: `uid00001`, `uid00002`, … */
function minter(): () => string {
  let n = 0;
  return () => {
    n += 1;
    return `uid${String(n).padStart(5, '0')}`;
  };
}

describe('openApiSpecOperations', () => {
  const operations = openApiSpecOperations(ORDERS_API);
  const of = (method: string, path: string) => {
    const found = operations.find((operation) => operation.method === method && operation.path === path);
    if (found === undefined) throw new Error(`no operation ${method} ${path}`);
    return found;
  };

  it('hands every operation under its path as the document templates it, with no server’s base path', () => {
    expect(operations.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /orders',
      'POST /orders',
      'GET /orders/{id}',
      'DELETE /orders/{id}',
      'GET /health',
    ]);
  });

  it('reads a written example as the body, with the content type and the headers that have a value', () => {
    expect(of('GET', '/orders').responses).toEqual([
      {
        name: '200 OK',
        status: 200,
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'X-Total', value: '2' },
        ],
        headersWithoutValue: 1,
        body: JSON.stringify([{ id: 42, status: 'open' }], null, 2),
        bodyFrom: 'written',
      },
    ]);
  });

  it('makes a JSON body from the schema where a response writes no example', () => {
    const [created] = of('POST', '/orders').responses;
    expect(created).toMatchObject({ name: '201 Created', status: 201, bodyFrom: 'schema' });
    expect(JSON.parse(created.body)).toEqual({ id: 0, status: 'open', placedAt: '2026-01-01T00:00:00Z' });
  });

  it('reads each named example as a response of its own, called by its status, the first line said of it and its name', () => {
    expect(
      of('POST', '/orders')
        .responses.slice(1)
        .map(({ name, status, body }) => [name, status, JSON.parse(body)]),
    ).toEqual([
      ['400 Bad request · missing', 400, { error: 'status is required' }],
      ['400 Bad request · unknown', 400, { error: 'status is unknown' }],
    ]);
  });

  it('makes no body from a schema that is not JSON, and reads a response that says no content as one with none', () => {
    expect(of('GET', '/orders/{id}').responses).toEqual([
      {
        name: '200 OK',
        status: 200,
        headers: [{ key: 'Content-Type', value: 'application/xml' }],
        headersWithoutValue: 0,
        body: '',
        bodyFrom: 'unmade',
      },
      { name: '404 Not found', status: 404, headers: [], headersWithoutValue: 0, body: '', bodyFrom: 'none' },
    ]);
    expect(of('DELETE', '/orders/{id}').responses).toEqual([
      { name: '204 Deleted', status: 204, headers: [], headersWithoutValue: 0, body: '', bodyFrom: 'none' },
    ]);
  });

  it('reads a status written as no number as 0', () => {
    expect(of('GET', '/health').responses.map(({ name, status }) => [name, status])).toEqual([
      ['default Any answer', 0],
      ['2XX Fine', 0],
    ]);
  });

  it('reads a 2.0 document’s responses by its own rules: the schema and the example beside it', () => {
    const [operation] = openApiSpecOperations(SWAGGER);
    expect(operation.path).toBe('/orders/{id}');
    expect(operation.responses.map(({ name, bodyFrom, body }) => [name, bodyFrom, JSON.parse(body)])).toEqual([
      ['200 OK', 'written', { id: 42 }],
      ['404 Not found', 'schema', { error: 'string' }],
    ]);
  });

  it('throws as the parse does over a text that is no document', () => {
    expect(() => openApiSpecOperations('{"asyncapi":"3.0.0"}')).toThrow(OpenApiParseError);
  });

  it('plans the document’s routes: one an operation with a status, the rest left out with the reason', () => {
    const plans = planSpecRoutes([], operations, minter());
    expect(plans.map((plan) => [plan.method, plan.path, plan.standing])).toEqual([
      ['GET', '/orders', 'new'],
      ['POST', '/orders', 'new'],
      ['GET', '/orders/:id', 'new'],
      ['DELETE', '/orders/:id', 'new'],
      ['GET', '/health', 'left-out'],
    ]);
    const post = plans[1];
    expect(post.standing === 'new' && post.answers.map(({ status, bodyFrom }) => [status, bodyFrom])).toEqual([
      [201, 'schema'],
      [400, 'written'],
      [400, 'written'],
    ]);
  });
});

describe('parseOpenApi — documented responses', () => {
  it('emits them only where asked, and changes nothing else of the parse', () => {
    const plain = parseOpenApi(ORDERS_API);
    const asked = parseOpenApi(ORDERS_API, { documentedResponses: true });
    expect(plain.requests.every((request) => request.documented === undefined)).toBe(true);
    expect(asked.requests.every((request) => request.documented !== undefined)).toBe(true);
    expect(asked.report.summary).toEqual(plain.report.summary);
    expect(asked.report.drops).toEqual(plain.report.drops);
    expect(asked.report.transforms).toEqual(plain.report.transforms);
  });
});
