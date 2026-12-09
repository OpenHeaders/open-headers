/**
 * Spec outline Add affordances — insertion planning's pure core.
 *
 * Pins the S6 contract: appends land after a section's last child with
 * the sibling's indentation (`- ` markers included), absent sections
 * are created (nested `components:` wrappers too), inserted names mint
 * uniqueness suffixes, operations take the first free verb, and every
 * applied plan yields a document that still parses — the round-trip
 * invariant the whole feature stands on.
 */

import { readSpecProblems } from '@openheaders/core/spec-problems';
import { buildOpenApiOutline } from '@openheaders/ui/workbench/components/specs/openapi-outline';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import {
  planSpecInsertion,
  type SpecInsertTarget,
} from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { OPENAPI_31_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

const errorsOf = (text: string) =>
  readSpecProblems(text, 'openapi-3.1').filter((problem) => problem.severity === 'error');

/** The rows a text's outline holds under a chain of keys, a group's first. */
function partsOf(text: string, ...keys: string[]): SpecOutlineNode[] {
  let level = buildOpenApiOutline(text) ?? [];
  for (const key of keys) level = level.find((node) => node.key === key)?.children ?? [];
  return level;
}

const SAMPLE = `openapi: '3.1.0'
info:
  title: Openheaders API
  version: '1.0.0'
servers:
  - url: https://api.openheaders.com
paths:
  /users:
    get:
      summary: List users
      responses:
        '200':
          description: OK
components:
  schemas:
    User:
      type: object
`;

function apply(content: string, target: SpecInsertTarget): string {
  const plan = planSpecInsertion(content, target);
  expect(plan).not.toBeNull();
  if (plan === null) return content;
  return content.slice(0, plan.offset) + plan.text + content.slice(plan.offset);
}

describe('planSpecInsertion', () => {
  it('appends a server after the last entry with the sibling prefix', () => {
    const plan = planSpecInsertion(SAMPLE, { kind: 'server' });
    expect(plan).not.toBeNull();
    if (plan === null) return;
    expect(plan.offset).toBe(SAMPLE.indexOf('paths:'));
    expect(plan.text).toBe("  - url: 'https://api.openheaders.com'\n    description: 'Server description'\n");
    const next = SAMPLE.slice(0, plan.offset) + plan.text + SAMPLE.slice(plan.offset);
    expect(partsOf(next, 'servers')).toHaveLength(2);
    expect(next.slice(plan.selectionStart, plan.selectionEnd)).toBe('https://api.openheaders.com');
  });

  it('creates an absent section at the document tail', () => {
    const next = apply(SAMPLE, { kind: 'tag' });
    expect(next.endsWith("tags:\n  - name: 'new-tag'\n    description: 'Tag description'\n")).toBe(true);
    expect(partsOf(next, 'tags').map((tag) => tag.label)).toEqual(['new-tag']);
  });

  it('appends a path and mints a unique key on repeat', () => {
    const once = apply(SAMPLE, { kind: 'path' });
    expect(partsOf(once, 'paths').map((p) => p.label)).toEqual(['/users', '/new-path']);
    const twice = apply(once, { kind: 'path' });
    expect(partsOf(twice, 'paths').map((p) => p.label)).toEqual(['/users', '/new-path', '/new-path-2']);
    expect(errorsOf(twice)).toEqual([]);
  });

  it('adds an operation with the first free verb', () => {
    const next = apply(SAMPLE, { kind: 'operation', pathKey: '/users' });
    const users = partsOf(next, 'paths', 'path:/users');
    expect(users.map((op) => op.method)).toEqual(['GET', 'POST']);
    expect(errorsOf(next)).toEqual([]);
  });

  it('returns null when every verb is taken or the path is unknown', () => {
    const allVerbs = `openapi: '3.1.0'
info:
  title: Full
  version: '1.0.0'
paths:
  /full:
    get: {}
    post: {}
    put: {}
    patch: {}
    delete: {}
    head: {}
    options: {}
`;
    expect(planSpecInsertion(allVerbs, { kind: 'operation', pathKey: '/full' })).toBeNull();
    expect(planSpecInsertion(SAMPLE, { kind: 'operation', pathKey: '/missing' })).toBeNull();
  });

  it('appends a schema into existing components.schemas with a unique name', () => {
    const once = apply(SAMPLE, { kind: 'schema' });
    expect(partsOf(once, 'components', 'components:schemas').map((s) => s.label)).toEqual(['User', 'NewSchema']);
    const twice = apply(once, { kind: 'schema' });
    expect(partsOf(twice, 'components', 'components:schemas').map((s) => s.label)).toEqual([
      'User',
      'NewSchema',
      'NewSchema2',
    ]);
  });

  it('creates the missing securitySchemes level inside existing components', () => {
    const next = apply(SAMPLE, { kind: 'securityScheme' });
    expect(partsOf(next, 'components', 'components:securitySchemes').map((s) => s.label)).toEqual([
      'NewSecurityScheme',
    ]);
    expect(errorsOf(next)).toEqual([]);
  });

  it('creates the full nested wrapper when components is absent', () => {
    const bare = "openapi: '3.1.0'\ninfo:\n  title: Bare\n  version: '1.0.0'\npaths:\n  /a:\n    get: {}\n";
    const next = apply(bare, { kind: 'schema' });
    expect(next.endsWith('components:\n  schemas:\n    NewSchema:\n      type: object\n')).toBe(true);
    expect(partsOf(next, 'components', 'components:schemas').map((s) => s.label)).toEqual(['NewSchema']);
  });

  it('security requirement references the first declared scheme', () => {
    const withScheme = apply(OPENAPI_31_SCAFFOLD, { kind: 'securityRequirement' });
    expect(partsOf(withScheme, 'security').map((s) => s.label)).toEqual(['BearerAuth', 'BearerAuth']);
    const withoutScheme = apply(SAMPLE, { kind: 'securityRequirement' });
    expect(partsOf(withoutScheme, 'security').map((s) => s.label)).toEqual(['NewSecurityScheme']);
  });

  it('matches a 4-space indented document', () => {
    const wide = `openapi: '3.1.0'
info:
    title: Wide
    version: '1.0.0'
servers:
    - url: https://api.openheaders.com
`;
    const plan = planSpecInsertion(wide, { kind: 'server' });
    expect(plan?.text).toBe("    - url: 'https://api.openheaders.com'\n      description: 'Server description'\n");
  });

  it('inserts under an empty section key', () => {
    const empty = "openapi: '3.1.0'\ninfo:\n  title: Empty\n  version: '1.0.0'\npaths:\n";
    const next = apply(empty, { kind: 'path' });
    expect(partsOf(next, 'paths').map((p) => p.label)).toEqual(['/new-path']);
    expect(errorsOf(next)).toEqual([]);
  });

  it('returns null on non-parsing buffers and flow-empty sections', () => {
    expect(planSpecInsertion('foo: [unclosed', { kind: 'server' })).toBeNull();
    expect(planSpecInsertion('- a list\n', { kind: 'server' })).toBeNull();
    const flow = "openapi: '3.1.0'\nservers: []\n";
    expect(planSpecInsertion(flow, { kind: 'server' })).toBeNull();
  });

  it('every target applied to the scaffold keeps it valid', () => {
    const targets: SpecInsertTarget[] = [
      { kind: 'server' },
      { kind: 'tag' },
      { kind: 'path' },
      { kind: 'operation', pathKey: '/notes/{noteId}' },
      { kind: 'schema' },
      { kind: 'securityScheme' },
      { kind: 'securityRequirement' },
    ];
    let doc = OPENAPI_31_SCAFFOLD;
    for (const target of targets) {
      doc = apply(doc, target);
      expect(errorsOf(doc)).toEqual([]);
    }
    // The scaffold fills every group, so each insert lands beside a sibling.
    expect(partsOf(doc, 'servers')).toHaveLength(2);
    expect(partsOf(doc, 'tags')).toHaveLength(2);
    expect(partsOf(doc, 'paths')).toHaveLength(3);
    expect(partsOf(doc, 'paths', 'path:/notes/{noteId}').map((op) => op.method)).toEqual(['GET', 'DELETE', 'POST']);
    expect(partsOf(doc, 'components', 'components:schemas')).toHaveLength(5);
    expect(partsOf(doc, 'components', 'components:securitySchemes')).toHaveLength(2);
    expect(partsOf(doc, 'security')).toHaveLength(2);
  });
});
