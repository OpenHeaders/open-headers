/**
 * OpenAPI outline derivation — the structure pane's pure core.
 *
 * Pins the Phase D contract: the vendor groups derive from the parsed
 * AST with character offsets pointing at each node's source position
 * (one `yaml.parseDocument` pass covers YAML and JSON — YAML 1.2 is a
 * superset of JSON), and a non-parsing buffer returns null so the pane
 * keeps the last good tree. Pins too which groups stand with no part in
 * them, the kinds of reusable part listed where the text holds one, and
 * what a path written as a reference lists.
 */

import { buildOpenApiOutline } from '@openheaders/ui/workbench/components/specs/openapi-outline';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { OPENAPI_31_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

const SAMPLE_YAML = `openapi: '3.1.0'
info:
  title: Openheaders API
  version: '1.0.0'
servers:
  - url: https://api.openheaders.io
  - url: https://staging.openheaders.io
tags:
  - name: users
  - name: status
paths:
  /users:
    get:
      summary: List users
      responses:
        '200':
          description: OK
    post:
      responses:
        '201':
          description: Created
  /status:
    get:
      responses:
        '200':
          description: OK
components:
  schemas:
    User:
      type: object
  securitySchemes:
    ApiKey:
      type: apiKey
      in: header
      name: X-Api-Key
security:
  - ApiKey: []
`;

const EMPTY_YAML = "openapi: '3.1.0'\ninfo:\n  title: Empty\n  version: '1.0.0'\n";

const FULL_YAML = `openapi: 3.1.0
info:
  title: Openheaders API
  version: '2.0.0'
paths:
  /users:
    get:
      summary: List users
      responses:
        '200':
          $ref: '#/components/responses/Users'
  /me:
    $ref: '#/components/pathItems/me'
  /elsewhere:
    $ref: './paths.yaml#/elsewhere'
  /nowhere:
    $ref: '#/components/pathItems/gone'
webhooks:
  userChanged:
    post:
      summary: A user changed
      responses:
        '204':
          description: Taken
  userRemoved:
    $ref: '#/components/pathItems/removed'
components:
  schemas:
    User:
      type: object
  responses:
    Users:
      description: The users
  parameters:
    limit:
      name: limit
      in: query
  examples:
    user:
      value: {}
  requestBodies:
    UserInput:
      content: {}
  headers:
    ETag:
      schema:
        type: string
  securitySchemes:
    ApiKey:
      type: apiKey
      in: header
      name: X-Api-Key
  links:
    readUser:
      operationId: readUser
  callbacks:
    done:
      '{$request.body#/url}':
        post:
          responses:
            '204':
              description: Taken
  pathItems:
    me:
      get:
        summary: Read the signed-in user
        responses:
          '200':
            description: OK
      delete:
        responses:
          '204':
            description: Gone
    removed:
      post:
        responses:
          '204':
            description: Taken
`;

function groupOf(groups: readonly SpecOutlineNode[] | null | undefined, key: string): SpecOutlineNode {
  const found = groups?.find((group) => group.key === key);
  if (found === undefined) throw new Error(`no group ${key}`);
  return found;
}

function labels(node: SpecOutlineNode): string[] {
  return node.children.map((child) => child.label);
}

describe('buildOpenApiOutline', () => {
  it('derives the vendor groups from a YAML document', () => {
    const outline = buildOpenApiOutline(SAMPLE_YAML);
    expect(outline?.map((group) => group.key)).toEqual(['servers', 'tags', 'paths', 'components', 'security']);

    expect(labels(groupOf(outline, 'servers'))).toEqual([
      'https://api.openheaders.io',
      'https://staging.openheaders.io',
    ]);
    expect(labels(groupOf(outline, 'tags'))).toEqual(['users', 'status']);
    expect(labels(groupOf(outline, 'paths'))).toEqual(['/users', '/status']);
    const components = groupOf(outline, 'components');
    expect(labels(components)).toEqual(['schemas', 'securitySchemes']);
    expect(labels(groupOf(components.children, 'components:schemas'))).toEqual(['User']);
    expect(labels(groupOf(components.children, 'components:securitySchemes'))).toEqual(['ApiKey']);
    expect(labels(groupOf(outline, 'security'))).toEqual(['ApiKey']);
  });

  it('nests operations under their path with method and summary', () => {
    const users = groupOf(groupOf(buildOpenApiOutline(SAMPLE_YAML), 'paths').children, 'path:/users');
    expect(users.children.map((op) => op.method)).toEqual(['GET', 'POST']);
    expect(users.children.map((op) => op.key)).toEqual(['operation:/users:get', 'operation:/users:post']);
    expect(users.children[0].label).toBe('List users');
    // No summary → the method itself is the label.
    expect(users.children[1].label).toBe('POST');
    expect(users.insert).toEqual({ kind: 'operation', pathKey: '/users' });
  });

  it('carries source offsets that point at each node', () => {
    const outline = buildOpenApiOutline(SAMPLE_YAML);
    const paths = groupOf(outline, 'paths');
    expect(paths.offset).toBe(SAMPLE_YAML.indexOf('paths:'));
    expect(paths.children[0].offset).toBe(SAMPLE_YAML.indexOf('/users:'));
    expect(paths.children[0].children[1].offset).toBe(SAMPLE_YAML.indexOf('post:'));
    expect(groupOf(outline, 'servers').children[1].offset).toBe(SAMPLE_YAML.indexOf('url: https://staging'));
    const schemas = groupOf(groupOf(outline, 'components').children, 'components:schemas');
    expect(schemas.children[0].offset).toBe(SAMPLE_YAML.indexOf('User:'));
  });

  it('carries section end offsets bounding each node for the editor highlight', () => {
    const outline = buildOpenApiOutline(SAMPLE_YAML);
    const paths = groupOf(outline, 'paths');

    // The /users path section spans its operations but not its sibling.
    const users = paths.children[0];
    expect(users.offset).not.toBeNull();
    expect(users.end).toBeDefined();
    if (users.offset === null || users.end === undefined) return;
    const usersSlice = SAMPLE_YAML.slice(users.offset, users.end);
    expect(usersSlice.startsWith('/users:')).toBe(true);
    expect(usersSlice).toContain("'201'");
    expect(usersSlice).not.toContain('/status:');

    // The paths group span covers every path.
    expect(paths.end).toBeDefined();
    if (paths.offset === null || paths.end === undefined) return;
    const pathsSlice = SAMPLE_YAML.slice(paths.offset, paths.end);
    expect(pathsSlice).toContain('/users:');
    expect(pathsSlice).toContain('/status:');
    expect(pathsSlice).not.toContain('components:');

    // A server row spans only its own entry.
    const server = groupOf(outline, 'servers').children[0];
    if (server.offset === null || server.end === undefined) return;
    expect(SAMPLE_YAML.slice(server.offset, server.end)).toContain('api.openheaders.io');
    expect(SAMPLE_YAML.slice(server.offset, server.end)).not.toContain('staging');

    // Absent sections carry no end.
    expect(groupOf(buildOpenApiOutline(EMPTY_YAML), 'servers').end).toBeUndefined();
  });

  it('derives the same structure from a JSON document', () => {
    const outline = buildOpenApiOutline(
      JSON.stringify(
        {
          openapi: '3.1.0',
          info: { title: 'Test API', version: '1.0.0' },
          servers: [{ url: 'https://api.openheaders.io' }],
          paths: {
            '/status': { get: { responses: { '200': { description: 'OK' } } } },
            '/me': { $ref: '#/components/pathItems/me' },
          },
          components: { pathItems: { me: { get: { summary: 'Read me', responses: {} } } } },
        },
        null,
        2,
      ),
    );
    expect(labels(groupOf(outline, 'servers'))).toEqual(['https://api.openheaders.io']);
    const paths = groupOf(outline, 'paths');
    expect(labels(paths)).toEqual(['/status', '/me']);
    expect(paths.children[0].children.map((op) => op.method)).toEqual(['GET']);
    // A reference is followed in a text written in flow style too.
    expect(labels(paths.children[1])).toEqual(['Read me']);
    expect(groupOf(outline, 'tags').children).toEqual([]);
  });

  it('lists the groups that take a part with none in them, at no place, and no other', () => {
    const outline = buildOpenApiOutline(EMPTY_YAML);
    expect(outline?.map((group) => group.key)).toEqual(['servers', 'tags', 'paths', 'components', 'security']);
    expect(groupOf(outline, 'servers').children).toEqual([]);
    expect(groupOf(outline, 'servers').offset).toBeNull();
    expect(groupOf(outline, 'paths').children).toEqual([]);
    const components = groupOf(outline, 'components');
    expect(components.children.map((sub) => sub.key)).toEqual(['components:schemas', 'components:securitySchemes']);
    expect(components.children.map((sub) => sub.children)).toEqual([[], []]);
    expect(components.children.map((sub) => sub.insert)).toEqual([{ kind: 'schema' }, { kind: 'securityScheme' }]);
    expect(groupOf(outline, 'security').children).toEqual([]);
  });

  it('returns null when the buffer does not parse to a mapping', () => {
    expect(buildOpenApiOutline('foo: [unclosed')).toBeNull();
    expect(buildOpenApiOutline('- just\n- a\n- list\n')).toBeNull();
    expect(buildOpenApiOutline('')).toBeNull();
  });

  it('outlines the blank scaffold', () => {
    const outline = buildOpenApiOutline(OPENAPI_31_SCAFFOLD);
    // Every group is filled on a fresh spec.
    expect(labels(groupOf(outline, 'servers'))).toEqual(['https://api.openheaders.com/v1']);
    expect(labels(groupOf(outline, 'tags'))).toEqual(['notes']);
    const paths = groupOf(outline, 'paths');
    expect(labels(paths)).toEqual(['/notes', '/notes/{noteId}']);
    expect(paths.children[0].children.map((op) => op.method)).toEqual(['GET', 'POST']);
    expect(paths.children[1].children.map((op) => op.method)).toEqual(['GET', 'DELETE']);
    const components = groupOf(outline, 'components');
    expect(labels(groupOf(components.children, 'components:schemas'))).toEqual([
      'NoteId',
      'Note',
      'NoteInput',
      'Error',
    ]);
    expect(labels(groupOf(components.children, 'components:securitySchemes'))).toEqual(['BearerAuth']);
    expect(labels(groupOf(outline, 'security'))).toEqual(['BearerAuth']);
  });

  it('lists a group for every kind of reusable part the text holds, the two a text is first given leading', () => {
    const components = groupOf(buildOpenApiOutline(FULL_YAML), 'components');
    expect(components.children.map((sub) => [sub.key, sub.label])).toEqual([
      ['components:schemas', 'schemas'],
      ['components:securitySchemes', 'securitySchemes'],
      ['components:responses', 'responses'],
      ['components:parameters', 'parameters'],
      ['components:examples', 'examples'],
      ['components:requestBodies', 'requestBodies'],
      ['components:headers', 'headers'],
      ['components:links', 'links'],
      ['components:callbacks', 'callbacks'],
      ['components:pathItems', 'pathItems'],
    ]);
    const responses = groupOf(components.children, 'components:responses');
    expect(responses.offset).toBe(FULL_YAML.indexOf('  responses:\n    Users:') + 2);
    expect(responses.insert).toBeUndefined();
    expect(responses.children).toEqual([
      expect.objectContaining({
        key: 'component:responses:Users',
        label: 'Users',
        kind: 'component',
        offset: FULL_YAML.indexOf('    Users:') + 4,
        children: [],
      }),
    ]);
    // A reusable path item is one row, as every reusable part is.
    const pathItems = groupOf(components.children, 'components:pathItems');
    expect(pathItems.children.map((item) => [item.key, item.kind, item.children])).toEqual([
      ['component:pathItems:me', 'component', []],
      ['component:pathItems:removed', 'component', []],
    ]);
  });

  it('lists the webhooks where the text holds one, each over its operations', () => {
    const outline = buildOpenApiOutline(FULL_YAML);
    expect(outline?.map((group) => group.key)).toEqual([
      'servers',
      'tags',
      'paths',
      'webhooks',
      'components',
      'security',
    ]);
    const webhooks = groupOf(outline, 'webhooks');
    expect(webhooks.offset).toBe(FULL_YAML.indexOf('webhooks:'));
    expect(webhooks.insert).toBeUndefined();
    expect(webhooks.children.map((hook) => [hook.key, hook.kind, hook.label])).toEqual([
      ['webhook:userChanged', 'webhook', 'userChanged'],
      ['webhook:userRemoved', 'webhook', 'userRemoved'],
    ]);
    expect(webhooks.children[0].children).toEqual([
      expect.objectContaining({
        key: 'webhook:userChanged:operation:post',
        kind: 'operation',
        method: 'POST',
        label: 'A user changed',
        offset: FULL_YAML.indexOf('    post:\n      summary: A user changed') + 4,
      }),
    ]);
    // A webhook written as a reference lists what its path item writes.
    expect(webhooks.children[1].children.map((op) => [op.key, op.method, op.label])).toEqual([
      ['webhook:userRemoved:operation:post', 'POST', 'POST'],
    ]);
  });

  it('gives a path written as a reference the operations its path item writes, each at its own place, and no Add', () => {
    const paths = groupOf(buildOpenApiOutline(FULL_YAML), 'paths');
    const me = groupOf(paths.children, 'path:/me');
    expect(me.offset).toBe(FULL_YAML.indexOf('/me:'));
    expect(me.insert).toBeUndefined();
    expect(me.children.map((op) => [op.key, op.method, op.label])).toEqual([
      ['operation:/me:get', 'GET', 'Read the signed-in user'],
      ['operation:/me:delete', 'DELETE', 'DELETE'],
    ]);
    expect(me.children[0].offset).toBe(FULL_YAML.indexOf('      get:\n        summary: Read the signed-in user') + 6);
    // A reference to another file, and one to nowhere, lists none.
    expect(groupOf(paths.children, 'path:/elsewhere').children).toEqual([]);
    expect(groupOf(paths.children, 'path:/elsewhere').insert).toBeUndefined();
    expect(groupOf(paths.children, 'path:/nowhere').children).toEqual([]);
  });
});
