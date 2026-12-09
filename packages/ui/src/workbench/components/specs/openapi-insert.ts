/**
 * OpenAPI's scaffolded parts — what an outline row's Add writes into an
 * OpenAPI text and under which section. Where the text lands is
 * `yaml-insert`'s.
 *
 * Inserted names mint a uniqueness suffix so a second click never
 * creates a duplicate key; an operation takes the path's first free
 * verb. No plan for a path the text no longer holds, or one with no
 * free verb left.
 */

import type { YAMLMap } from 'yaml';
import { isMap, isScalar, isSeq } from 'yaml';
import { type SpecSnippet, uniqueName } from './spec-insertion';
import { findPair, keysAt, mapAt, mapKeys, type YamlInsertPlan, type YamlSection } from './yaml-insert';

export type OpenApiInsertTarget =
  | { kind: 'server' }
  | { kind: 'tag' }
  | { kind: 'path' }
  | { kind: 'operation'; pathKey: string }
  | { kind: 'schema' }
  | { kind: 'securityScheme' }
  | { kind: 'securityRequirement' };

const OPERATION_VERBS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];

const SECTIONS: Record<Exclude<OpenApiInsertTarget['kind'], 'operation'>, YamlSection> = {
  server: { path: ['servers'], seq: true },
  tag: { path: ['tags'], seq: true },
  path: { path: ['paths'], seq: false },
  schema: { path: ['components', 'schemas'], seq: false },
  securityScheme: { path: ['components', 'securitySchemes'], seq: false },
  securityRequirement: { path: ['security'], seq: true },
};

function serverSnippet(): SpecSnippet {
  const token = 'https://api.openheaders.com';
  return { lines: [`url: '${token}'`, `description: 'Server description'`], token };
}

function existingTagNames(root: YAMLMap): Set<string> {
  const names = new Set<string>();
  const tags = findPair(root, 'tags');
  if (tags && isSeq(tags.value)) {
    for (const item of tags.value.items) {
      if (!isMap(item)) continue;
      const name = findPair(item, 'name');
      if (name && isScalar(name.value) && typeof name.value.value === 'string') names.add(name.value.value);
    }
  }
  return names;
}

function tagSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('new-tag', existingTagNames(root), '-');
  return { lines: [`name: '${token}'`, `description: 'Tag description'`], token };
}

function operationLines(verb: string): string[] {
  return [`${verb}:`, `  summary: 'New operation'`, '  responses:', `    '200':`, `      description: 'OK'`];
}

function pathSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('/new-path', keysAt(root, SECTIONS.path.path), '-');
  return { lines: [`${token}:`, ...operationLines('get').map((line) => `  ${line}`)], token };
}

function operationSnippet(root: YAMLMap, pathKey: string): SpecSnippet | null {
  const paths = mapAt(root, SECTIONS.path.path);
  const pathPair = paths ? findPair(paths, pathKey) : null;
  if (!pathPair) return null;
  const taken = isMap(pathPair.value) ? mapKeys(pathPair.value) : new Set<string>();
  const verb = OPERATION_VERBS.find((candidate) => !taken.has(candidate));
  return verb === undefined ? null : { lines: operationLines(verb), token: 'New operation' };
}

function schemaSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('NewSchema', keysAt(root, SECTIONS.schema.path), '');
  return { lines: [`${token}:`, '  type: object'], token };
}

function securitySchemeSnippet(root: YAMLMap): SpecSnippet {
  const token = uniqueName('NewSecurityScheme', keysAt(root, SECTIONS.securityScheme.path), '');
  return { lines: [`${token}:`, '  type: apiKey', '  in: header', `  name: 'X-Api-Key'`], token };
}

function securityRequirementSnippet(root: YAMLMap): SpecSnippet {
  // Reference the first declared scheme so the inserted requirement is
  // immediately valid; the placeholder name otherwise.
  const declared = [...keysAt(root, SECTIONS.securityScheme.path)];
  const token = declared[0] ?? 'NewSecurityScheme';
  return { lines: [`${token}: []`], token };
}

/** What a target writes into the OpenAPI text whose root mapping is `root`, and where; null where it has nothing to write. */
export function openApiInsertPlan(root: YAMLMap, target: OpenApiInsertTarget): YamlInsertPlan | null {
  switch (target.kind) {
    case 'server':
      return { snippet: serverSnippet(), section: SECTIONS.server };
    case 'tag':
      return { snippet: tagSnippet(root), section: SECTIONS.tag };
    case 'path':
      return { snippet: pathSnippet(root), section: SECTIONS.path };
    case 'schema':
      return { snippet: schemaSnippet(root), section: SECTIONS.schema };
    case 'securityScheme':
      return { snippet: securitySchemeSnippet(root), section: SECTIONS.securityScheme };
    case 'securityRequirement':
      return { snippet: securityRequirementSnippet(root), section: SECTIONS.securityRequirement };
    case 'operation': {
      const snippet = operationSnippet(root, target.pathKey);
      return snippet === null
        ? null
        : { snippet, section: { path: [...SECTIONS.path.path, target.pathKey], seq: false } };
    }
  }
}
