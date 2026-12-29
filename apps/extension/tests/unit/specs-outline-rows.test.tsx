// @vitest-environment jsdom
/**
 * A spec's outline under its row in the sidebar: a row a spec, opened
 * into a row a group and a row a part; the request tree's method tag on
 * an operation, no count at any row's end, the root file marked; a row's
 * click as a command to the spec's tab, by outline key; `+` on a group
 * that takes a part, on OpenAPI alone and by what the text is written
 * in, whatever its file is named; the filter by a spec's name
 * or a part's; the outline read from an open tab's text before the
 * saved one, parsed only when asked and once per text; the row of the
 * part an open tab says the sidebar marks, selected in the spec's own
 * row's place, which the tab's caret alone does not move.
 */

import { schemaFromSdl, schemaToIntrospection } from '@openheaders/core/graphql';
import { SPEC_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Spec, SpecFile } from '@openheaders/core/types';
import { replaceOwnedKeys } from '@openheaders/ui/workbench/components/sidebar/expanded-key-ownership';
import { createRowReveal } from '@openheaders/ui/workbench/components/sidebar/frame/use-row-reveal';
import {
  specExpandableRowIds,
  specMarkedRowId,
  specNodeId,
  specOutlineNodeId,
} from '@openheaders/ui/workbench/components/sidebar/spec-outline-rows';
import { SPECS_TREE } from '@openheaders/ui/workbench/components/sidebar/trees/specs/spec-rows';
import { useSpecTree } from '@openheaders/ui/workbench/components/sidebar/trees/specs/use-spec-tree';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { useSidebarInteraction } from '@openheaders/ui/workbench/components/sidebar/useSidebarInteraction';
import { useSpecOutlines } from '@openheaders/ui/workbench/components/sidebar/useSpecOutlines';
import {
  __resetSpecEditorCommandsForTests,
  postSpecEditorCommand,
  subscribeSpecEditorCommands,
  takeSpecEditorCommand,
} from '@openheaders/ui/workbench/components/specs/spec-editor-commands';
import {
  __resetSpecLiveCaretsForTests,
  publishSpecLiveCaret,
  publishSpecLiveMark,
  retractSpecLiveCaret,
} from '@openheaders/ui/workbench/components/specs/spec-live-caret';
import {
  __resetSpecLiveOutlinesForTests,
  publishSpecLiveOutline,
  retractSpecLiveOutline,
  type SpecLiveOutline,
} from '@openheaders/ui/workbench/components/specs/spec-live-outline';
import {
  findSpecOutlineSpan,
  type SpecOutlineNode,
  specFileOutlineKey,
} from '@openheaders/ui/workbench/components/specs/spec-outline';
import { specAcceptsInserts } from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
  GRAPHQL_SDL_SCAFFOLD,
  OPENAPI_31_SCAFFOLD,
  PROTO3_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { ASYNCAPI_26_WEBSOCKET_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold-asyncapi-26';
import type { SpecTextSyntax } from '@openheaders/ui/workbench/components/specs/spec-text-syntax';
import * as specValidation from '@openheaders/ui/workbench/components/specs/spec-validation';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import type { ItemType } from 'antd/es/menu/interface';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOTE_TOPICS } from '../__fixtures__/asyncapi-note-topics';
import { EVERY_ROW_CONTROL } from '../helpers/row-offers';
import { facesOf } from '../helpers/sidebar-tree';

const ROOT: SpecFile = { uid: 'fil00001', fileName: 'index.yaml', content: OPENAPI_31_SCAFFOLD };

function makeSpec(overrides: Partial<Spec> = {}): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/notes-spc00001',
    name: 'Notes API',
    format: 'openapi-3.1',
    rootFileUid: ROOT.uid,
    files: [ROOT],
    ...overrides,
  };
}

const SPEC_ID = specNodeId('spc00001');
const rowId = (outlineKey: string) => specOutlineNodeId('spc00001', outlineKey);

function nodesOf(
  specs: Spec[],
  options: {
    expanded?: string[];
    filterText?: string;
    drifted?: string[];
    dirty?: string[];
    sectionOpen?: boolean;
  } = {},
) {
  const calls = {
    toggleExpand: vi.fn(),
    setRenamingId: vi.fn(),
    renameSpec: vi.fn(),
    deleteSpec: vi.fn(),
    renameSpecFile: vi.fn(),
    makeSpecRootFile: vi.fn(),
    deleteSpecFile: vi.fn(),
    onSelectSpec: vi.fn(),
    confirmDelete: vi.fn((_name: string, onConfirm: () => void) => onConfirm()),
  };
  const expanded = new Set(options.expanded ?? []);
  const drifted = new Set(options.drifted ?? []);
  const { result } = renderHook(() =>
    useSpecTree(
      {
        offers: EVERY_ROW_CONTROL.specs,
        specs,
        sectionOpen: options.sectionOpen ?? true,
        outlineOf: useSpecOutlines(specs),
        driftedSpecUids: drifted,
        dirtySpecUids: new Set(options.dirty ?? []),
        filterText: options.filterText ?? '',
        // A live filter reveals every branch, as the sidebar's own predicate does.
        isExpandedKey: (id) => (options.filterText ? true : expanded.has(id)),
      },
      calls,
    ),
  );
  const tree = result.current;
  return { nodes: facesOf(tree), rows: tree.rows, faces: { [SPECS_TREE]: tree.faceOf }, calls };
}

const byId = (nodes: TreeNode[], id: string): TreeNode => {
  const node = nodes.find((held) => held.id === id);
  if (node === undefined) throw new Error(`no row ${id}`);
  return node;
};

const textOf = (node: React.ReactNode): string => {
  const { container, unmount } = render(<span>{node}</span>);
  const text = container.textContent ?? '';
  unmount();
  return text;
};

const menuKeys = (items: ItemType[] | undefined): string[] => (items ?? []).map((item) => String(item?.key));

/** What an open tab says of the scaffold's text. */
const liveOutline = (groups: SpecOutlineNode[], syntax: SpecTextSyntax): SpecLiveOutline => ({
  groups,
  syntax,
  format: 'openapi-3.1',
  version: { major: 3, minor: 1, edition: false },
  text: OPENAPI_31_SCAFFOLD,
  behind: false,
});

afterEach(() => {
  cleanup();
  __resetSpecEditorCommandsForTests();
  __resetSpecLiveOutlinesForTests();
  __resetSpecLiveCaretsForTests();
  vi.restoreAllMocks();
});

describe('a spec and its outline rows', () => {
  it('a spec is one row that opens; its groups show under it only while it is expanded, Files last', () => {
    const spec = makeSpec();
    const closed = nodesOf([spec]).nodes;
    expect(closed.map((node) => node.label)).toEqual(['Notes API']);
    expect(closed[0]).toMatchObject({
      id: 'spec-spc00001',
      expandable: true,
      canRename: true,
      canDelete: true,
      awareness: { entityType: SPEC_ENTITY_TYPE, entityId: 'spc00001' },
    });

    const { nodes } = nodesOf([spec], { expanded: [SPEC_ID] });
    expect(nodes.map((node) => [node.label, node.depth, node.parentId, node.expandable])).toEqual([
      ['Notes API', 0, undefined, true],
      ['Servers', 1, SPEC_ID, true],
      ['Paths / Endpoints', 1, SPEC_ID, true],
      ['Components', 1, SPEC_ID, true],
      ['Tags', 1, SPEC_ID, true],
      ['Security', 1, SPEC_ID, true],
      ['Files', 1, SPEC_ID, true],
    ]);
  });

  const markOf = (node: TreeNode) => {
    const { container, unmount } = render(<span>{node.icon}</span>);
    const tag = container.querySelector('[data-testid="spec-format-tag"]');
    const read = [[...(tag?.children ?? [])].map((part) => part.textContent), tag?.getAttribute('title')];
    unmount();
    return read;
  };
  const rowMark = (format: Spec['format'], content: string) =>
    markOf(nodesOf([makeSpec({ format, files: [{ ...ROOT, content }] })]).nodes[0]);

  it('a spec leads with its format’s word and the version its text declares, named whole at a hover; GraphQL with its word alone', () => {
    expect([
      rowMark('openapi-3.1', OPENAPI_31_SCAFFOLD),
      rowMark('openapi-3.1', 'openapi: 3.2.0\ninfo:\n  title: Notes\n'),
      rowMark('openapi-3.1', 'openapi: 3.0.3\n'),
      rowMark('openapi-3.0', 'swagger: "2.0"\n'),
      rowMark('asyncapi', ASYNCAPI_30_MQTT_SCAFFOLD),
      rowMark('asyncapi', 'asyncapi: 2.6.0\n'),
      rowMark('asyncapi', '{ "asyncapi": "3.1.0" }'),
      rowMark('protobuf', PROTO3_SCAFFOLD),
      rowMark('protobuf', 'syntax = "proto2";\n'),
      rowMark('protobuf', 'edition = "2023";\n'),
      rowMark('graphql', GRAPHQL_SDL_SCAFFOLD),
    ]).toEqual([
      [['OAS', '3.1'], 'OpenAPI 3.1'],
      [['OAS', '3.2'], 'OpenAPI 3.2'],
      [['OAS', '3.0'], 'OpenAPI 3.0'],
      [['OAS', '2.0'], 'OpenAPI 2.0'],
      [['ASYNC', '3.0'], 'AsyncAPI 3.0'],
      [['ASYNC', '2.6'], 'AsyncAPI 2.6'],
      [['ASYNC', '3.1'], 'AsyncAPI 3.1'],
      [['PROTO', '3'], 'Protobuf 3'],
      [['PROTO', '2'], 'Protobuf 2'],
      [['PROTO', '2023'], 'Protobuf Edition 2023'],
      [['GQL'], 'GraphQL'],
    ]);
  });

  it('a spec whose text declares no version says the one it was made as', () => {
    expect([
      rowMark('openapi-3.1', ''),
      rowMark('openapi-3.0', 'info:\n  title: Notes\n'),
      rowMark('asyncapi', 'asyncapi:\n'),
      rowMark('protobuf', '// nothing yet\n'),
    ]).toEqual([
      [['OAS', '3.1'], 'OpenAPI 3.1'],
      [['OAS', '3.0'], 'OpenAPI 3.0'],
      [['ASYNC', '3.0'], 'AsyncAPI 3.0'],
      [['PROTO', '3'], 'Protobuf 3'],
    ]);
  });

  it('a spec with an open tab says the version that tab last read, and its saved text’s once the tab closes', () => {
    const spec = makeSpec();
    const groups = specValidation.buildSpecOutlineGroups(OPENAPI_31_SCAFFOLD, 'openapi-3.1') ?? [];
    publishSpecLiveOutline('spc00001', {
      ...liveOutline(groups, 'yaml'),
      version: { major: 3, minor: 2, edition: false },
    });
    expect(markOf(nodesOf([spec]).nodes[0])).toEqual([['OAS', '3.2'], 'OpenAPI 3.2']);
    retractSpecLiveOutline('spc00001');
    expect(markOf(nodesOf([spec]).nodes[0])).toEqual([['OAS', '3.1'], 'OpenAPI 3.1']);
  });

  it('no group ends with a count of what it holds, Files neither, and every group leads with a glyph', () => {
    const { nodes } = nodesOf([makeSpec()], { expanded: [SPEC_ID, rowId('components')] });
    expect(nodes.slice(1).map((node) => [node.label, node.badge])).toEqual([
      ['Servers', undefined],
      ['Paths / Endpoints', undefined],
      ['Components', undefined],
      ['Schemas', undefined],
      ['Security Schemes', undefined],
      ['Tags', undefined],
      ['Security', undefined],
      ['Files', undefined],
    ]);
    for (const node of nodes.slice(1)) {
      const { container, unmount } = render(<span>{node.icon}</span>);
      expect(container.querySelector('svg'), node.label).not.toBeNull();
      unmount();
    }
  });

  it('an operation leads with the request tree’s method tag in its short form; a plain name leads with nothing', () => {
    const { nodes } = nodesOf([makeSpec()], {
      expanded: [SPEC_ID, rowId('paths'), rowId('path:/notes'), rowId('path:/notes/{noteId}')],
    });
    const rows = nodes.filter((node) => node.depth >= 2).map((node) => [textOf(node.icon), node.label, node.depth]);
    expect(rows).toEqual([
      ['', '/notes', 2],
      ['GET', 'List notes', 3],
      ['POST', 'Create a note', 3],
      ['', '/notes/{noteId}', 2],
      ['GET', 'Read a note', 3],
      ['DEL', 'Delete a note', 3],
    ]);
    // A path does not count its operations either.
    expect(byId(nodes, rowId('path:/notes')).badge).toBeUndefined();
  });

  it('an operation with no summary reads as its method and its path', () => {
    const content =
      "openapi: '3.1.0'\ninfo:\n  title: T\n  version: '1'\npaths:\n  /status:\n    get:\n      responses: {}\n";
    const { nodes } = nodesOf([makeSpec({ files: [{ ...ROOT, content }] })], {
      expanded: [SPEC_ID, rowId('paths'), rowId('path:/status')],
    });
    const operation = byId(nodes, rowId('operation:/status:get'));
    expect([textOf(operation.icon), operation.label]).toEqual(['GET', '/status']);
  });

  it('an OpenAPI document’s webhooks and every other kind of reusable part it holds are groups of their own, each worded and with a glyph', () => {
    const content = `openapi: 3.1.0
info:
  title: T
  version: '1'
paths:
  /me:
    $ref: '#/components/pathItems/me'
webhooks:
  noteChanged:
    post:
      responses: {}
components:
  responses:
    NotFound:
      description: No such note
  parameters:
    limit:
      name: limit
      in: query
  examples:
    note:
      value: {}
  requestBodies:
    NoteInput:
      content: {}
  headers:
    ETag:
      schema:
        type: string
  links:
    readNote:
      operationId: readNote
  callbacks:
    done: {}
  pathItems:
    me:
      get:
        summary: Read the signed-in person
`;
    const { nodes } = nodesOf([makeSpec({ files: [{ ...ROOT, content }] })], {
      expanded: [
        SPEC_ID,
        rowId('paths'),
        rowId('path:/me'),
        rowId('webhooks'),
        rowId('webhook:noteChanged'),
        rowId('components'),
        rowId('components:responses'),
      ],
    });
    expect(nodes.slice(1).map((node) => [textOf(node.icon), node.label, node.depth])).toEqual([
      ['', 'Servers', 1],
      ['', 'Paths / Endpoints', 1],
      ['', '/me', 2],
      // A path written as a reference lists what its path item writes.
      ['GET', 'Read the signed-in person', 3],
      ['', 'Webhooks', 1],
      ['', 'noteChanged', 2],
      // An operation with no summary reads as its method and its webhook.
      ['POST', 'noteChanged', 3],
      ['', 'Components', 1],
      ['', 'Schemas', 2],
      ['', 'Security Schemes', 2],
      ['', 'Responses', 2],
      ['', 'NotFound', 3],
      ['', 'Parameters', 2],
      ['', 'Examples', 2],
      ['', 'Request Bodies', 2],
      ['', 'Headers', 2],
      ['', 'Links', 2],
      ['', 'Callbacks', 2],
      ['', 'Path Items', 2],
      ['', 'Tags', 1],
      ['', 'Security', 1],
      ['', 'Files', 1],
    ]);
    for (const node of nodes.filter((held) => held.depth > 0 && held.expandable)) {
      const { container, unmount } = render(<span>{node.icon}</span>);
      const isGroup = !['/me', 'noteChanged'].includes(String(node.label));
      expect(container.querySelector('svg') !== null, String(node.label)).toBe(isGroup);
      unmount();
    }
    // The path takes no operation of its own: one would stand beside its reference.
    expect(byId(nodes, rowId('path:/me')).canAddChild).toBe(false);
  });

  it('a row’s click opens the spec’s tab with a command that names the part, and toggles a row that holds parts', () => {
    const { nodes, calls } = nodesOf([makeSpec()], { expanded: [SPEC_ID, rowId('paths'), rowId('path:/notes')] });

    nodes[0].onOpen?.();
    expect(calls.toggleExpand).toHaveBeenCalledWith(SPEC_ID);
    expect(calls.onSelectSpec).toHaveBeenCalledWith('spc00001', 'Notes API');
    expect(takeSpecEditorCommand('spc00001')).toBeNull();

    calls.toggleExpand.mockClear();
    byId(nodes, rowId('operation:/notes:post')).onOpen?.();
    expect(calls.toggleExpand).not.toHaveBeenCalled();
    expect(calls.onSelectSpec).toHaveBeenLastCalledWith('spc00001', 'Notes API');
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'reveal',
      outlineKey: 'operation:/notes:post',
      fromRows: true,
    });

    byId(nodes, rowId('paths')).onOpen?.();
    expect(calls.toggleExpand).toHaveBeenCalledWith(rowId('paths'));
    expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'reveal', outlineKey: 'paths', fromRows: true });
  });

  it('a group whose section the text does not hold opens the tab and reveals nothing', () => {
    const content = "openapi: '3.1.0'\ninfo:\n  title: T\n  version: '1'\n";
    const { nodes, calls } = nodesOf([makeSpec({ files: [{ ...ROOT, content }] })], { expanded: [SPEC_ID] });
    const servers = byId(nodes, rowId('servers'));
    expect(servers.expandable).toBe(false);
    expect(servers.badge).toBeUndefined();
    servers.onOpen?.();
    expect(calls.onSelectSpec).toHaveBeenCalledWith('spc00001', 'Notes API');
    expect(takeSpecEditorCommand('spc00001')).toBeNull();
  });

  it('a group that takes a part and a path offer it on +, as a command to add; Components and Files offer none', () => {
    const { nodes, calls } = nodesOf([makeSpec()], { expanded: [SPEC_ID, rowId('paths'), rowId('components')] });
    const offers = nodes.filter((node) => node.canAddChild).map((node) => node.label);
    expect(offers).toEqual([
      'Servers',
      'Paths / Endpoints',
      '/notes',
      '/notes/{noteId}',
      'Schemas',
      'Security Schemes',
      'Tags',
      'Security',
    ]);

    const add = byId(nodes, rowId('path:/notes')).addMenuItems?.[0];
    expect(add && 'label' in add ? add.label : null).toBe('Add operation');
    if (add && 'onClick' in add) add.onClick?.({} as never);
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'insert',
      target: { kind: 'operation', pathKey: '/notes' },
      fromRows: true,
    });
    expect(calls.onSelectSpec).toHaveBeenCalledWith('spc00001', 'Notes API');
  });

  it('an OpenAPI or AsyncAPI document takes a part only when written in YAML; a format with a syntax of its own is not asked', () => {
    expect(specAcceptsInserts('openapi-3.1', 'yaml')).toBe(true);
    expect(specAcceptsInserts('openapi-3.1', 'json')).toBe(false);
    expect(specAcceptsInserts('asyncapi', 'yaml')).toBe(true);
    expect(specAcceptsInserts('asyncapi', 'json')).toBe(false);
    // The held syntax of such a format is its file name's and says nothing of its text.
    expect(specAcceptsInserts('graphql', 'json')).toBe(true);
    expect(specAcceptsInserts('protobuf', 'yaml')).toBe(true);

    const json = makeSpec({ files: [{ ...ROOT, fileName: 'index.json', content: '{"openapi":"3.1.0","paths":{}}' }] });
    expect(nodesOf([json], { expanded: [SPEC_ID] }).nodes.some((node) => node.canAddChild)).toBe(false);
  });

  it('a GraphQL schema in SDL offers a field on a root operation and a definition on every other group; an introspection result offers none', () => {
    const graphql = (fileName: string, content: string) =>
      makeSpec({ format: 'graphql', files: [{ ...ROOT, fileName, content }] });
    const { nodes, calls } = nodesOf([graphql('index.graphql', GRAPHQL_SDL_SCAFFOLD)], { expanded: [SPEC_ID] });
    const reads = nodes
      .filter((node) => node.canAddChild)
      .map((node) => {
        const add = node.addMenuItems?.[0];
        return [node.label, add && 'label' in add ? add.label : null];
      });
    expect(reads).toEqual([
      ['Query', 'Add field'],
      ['Mutation', 'Add field'],
      ['Subscription', 'Add field'],
      ['Types', 'Add type'],
      ['Interfaces', 'Add interface'],
      ['Unions', 'Add union'],
      ['Enums', 'Add enum'],
      ['Inputs', 'Add input'],
      ['Scalars', 'Add scalar'],
      ['Directives', 'Add directive'],
    ]);

    const add = byId(nodes, rowId('mutation')).addMenuItems?.[0];
    if (add && 'onClick' in add) add.onClick?.({} as never);
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'insert',
      target: { kind: 'graphqlField', typeName: 'Mutation' },
      fromRows: true,
    });
    expect(calls.onSelectSpec).toHaveBeenCalledWith('spc00001', 'Notes API');

    const built = schemaFromSdl(GRAPHQL_SDL_SCAFFOLD).schema;
    if (built === null) throw new Error('the scaffold builds');
    const introspection = graphql('index.json', JSON.stringify({ data: schemaToIntrospection(built) }));
    const rows = nodesOf([introspection], { expanded: [SPEC_ID] }).nodes;
    expect(rows.map((node) => node.label)).toContain('Query');
    expect(rows.some((node) => node.canAddChild)).toBe(false);
  });

  it('a Protobuf document offers a service, a message and an enum on their groups and an rpc on a service’s row', () => {
    const proto = makeSpec({
      format: 'protobuf',
      files: [{ ...ROOT, fileName: 'index.proto', content: PROTO3_SCAFFOLD }],
    });
    const { nodes, calls } = nodesOf([proto], { expanded: [SPEC_ID, rowId('services'), rowId('messages')] });
    const reads = nodes
      .filter((node) => node.canAddChild)
      .map((node) => {
        const add = node.addMenuItems?.[0];
        return [node.label, add && 'label' in add ? add.label : null];
      });
    expect(reads).toEqual([
      ['Services', 'Add service'],
      ['NotesService', 'Add rpc'],
      ['Messages', 'Add message'],
      ['Enums', 'Add enum'],
    ]);

    const add = byId(nodes, rowId('service:sample.notes.v1.NotesService')).addMenuItems?.[0];
    if (add && 'onClick' in add) add.onClick?.({} as never);
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'insert',
      target: { kind: 'protoRpc', serviceName: 'sample.notes.v1.NotesService' },
      fromRows: true,
    });
    expect(calls.onSelectSpec).toHaveBeenCalledWith('spc00001', 'Notes API');
  });

  it('an AsyncAPI 3 document’s groups offer their part on +, a channel’s row and Components none', () => {
    const asyncapi = (content: string) => makeSpec({ format: 'asyncapi', files: [{ ...ROOT, content }] });
    const expanded = [SPEC_ID, rowId('channels'), rowId('components')];
    const { nodes, calls } = nodesOf([asyncapi(ASYNCAPI_30_WEBSOCKET_SCAFFOLD)], { expanded });
    const reads = nodes
      .filter((node) => node.canAddChild)
      .map((node) => {
        const add = node.addMenuItems?.[0];
        return [node.label, add && 'label' in add ? add.label : null];
      });
    expect(reads).toEqual([
      ['Servers', 'Add server'],
      ['Channels', 'Add channel'],
      ['Operations', 'Add operation'],
      ['Schemas', 'Add schema'],
      ['Messages', 'Add message'],
      ['Tags', 'Add tag'],
    ]);
    const addTag = byId(nodes, rowId('tags')).addMenuItems?.[0];
    if (addTag && 'onClick' in addTag) addTag.onClick?.({} as never);
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'insert',
      target: { kind: 'asyncTag' },
      fromRows: true,
    });

    const add = byId(nodes, rowId('channels')).addMenuItems?.[0];
    if (add && 'onClick' in add) add.onClick?.({} as never);
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'insert',
      target: { kind: 'asyncChannel' },
      fromRows: true,
    });
    expect(calls.onSelectSpec).toHaveBeenCalledWith('spc00001', 'Notes API');

    const offers = (content: string) =>
      nodesOf([asyncapi(content)], { expanded }).nodes.some((node) => node.canAddChild);
    // Written in JSON: no part is offered. A 2.x text is offered its own.
    expect(offers('{"asyncapi":"3.0.0","info":{"title":"T","version":"1"},"channels":{}}')).toBe(false);
    expect(offers(ASYNCAPI_26_WEBSOCKET_SCAFFOLD)).toBe(true);
  });

  it('an AsyncAPI document’s Components lists a group for each other kind of reusable part it holds, and none for a kind it lacks', () => {
    const asyncapi = (content: string) => makeSpec({ format: 'asyncapi', files: [{ ...ROOT, content }] });
    const expanded = [SPEC_ID, rowId('components'), rowId('components:securitySchemes')];
    const under = (nodes: TreeNode[], outlineKey: string) =>
      nodes.filter((node) => node.parentId === rowId(outlineKey));
    const { nodes } = nodesOf([asyncapi(NOTE_TOPICS)], { expanded });
    // Every group takes a new part of its own kind, named on its `+`.
    const adds = (node: TreeNode) => {
      const add = node.addMenuItems?.[0];
      return add && 'label' in add ? add.label : null;
    };
    expect(under(nodes, 'components').map((node) => [node.label, adds(node)])).toEqual([
      ['Schemas', 'Add schema'],
      ['Messages', 'Add message'],
      ['Security Schemes', 'Add security scheme'],
      ['Servers', 'Add server'],
      ['Server Variables', 'Add server variable'],
      ['Parameters', 'Add parameter'],
      ['Operation Traits', 'Add operation trait'],
      ['Tags', 'Add tag'],
    ]);
    const add = byId(nodes, rowId('components:serverVariables')).addMenuItems?.[0];
    if (add && 'onClick' in add) add.onClick?.({} as never);
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'insert',
      target: { kind: 'asyncComponent', section: 'serverVariables' },
      fromRows: true,
    });
    expect(under(nodes, 'components').every((node) => node.icon !== null)).toBe(true);
    expect(under(nodes, 'components:securitySchemes').map((node) => node.label)).toEqual([
      'userPassword',
      'clientCertificate',
    ]);
    byId(nodes, rowId('component:securitySchemes:userPassword')).onOpen?.();
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'reveal',
      outlineKey: 'component:securitySchemes:userPassword',
      fromRows: true,
    });

    const starter = nodesOf([asyncapi(ASYNCAPI_30_WEBSOCKET_SCAFFOLD)], { expanded }).nodes;
    expect(under(starter, 'components').map((node) => node.label)).toEqual(['Schemas', 'Messages']);
  });

  it('a closed spec takes a part by what its saved text is written in, not by its file’s name', () => {
    const offers = (spec: Spec) => nodesOf([spec], { expanded: [SPEC_ID] }).nodes.some((node) => node.canAddChild);
    expect(offers(makeSpec({ files: [{ ...ROOT, fileName: 'index.json' }] }))).toBe(true);
    expect(offers(makeSpec({ files: [{ ...ROOT, content: '{"openapi":"3.1.0","paths":{}}' }] }))).toBe(false);
  });

  it('an open tab’s word on its text stands before the saved text’s', () => {
    const spec = makeSpec();
    const groups = specValidation.buildSpecOutlineGroups(OPENAPI_31_SCAFFOLD, 'openapi-3.1') ?? [];
    publishSpecLiveOutline('spc00001', liveOutline(groups, 'json'));
    expect(nodesOf([spec], { expanded: [SPEC_ID] }).nodes.some((node) => node.canAddChild)).toBe(false);
    publishSpecLiveOutline('spc00001', liveOutline(groups, 'yaml'));
    expect(nodesOf([spec], { expanded: [SPEC_ID] }).nodes.some((node) => node.canAddChild)).toBe(true);
  });

  it('Files lists the spec’s files, the root one marked; a file is renamed, made root and deleted from its row', async () => {
    const other: SpecFile = { uid: 'fil00002', fileName: 'shared.yaml', content: 'components: {}\n' };
    const spec = makeSpec({ files: [ROOT, other] });
    const { nodes, calls } = nodesOf([spec], { expanded: [SPEC_ID, rowId('files')] });
    const root = byId(nodes, rowId(specFileOutlineKey(ROOT.uid)));
    const second = byId(nodes, rowId(specFileOutlineKey(other.uid)));

    expect([root.label, textOf(root.badge), root.depth, root.parentId]).toEqual([
      'index.yaml',
      'ROOT',
      2,
      rowId('files'),
    ]);
    expect([second.label, second.badge]).toEqual(['shared.yaml', undefined]);
    expect(menuKeys(root.actionMenuItems)).toEqual(['rename']);
    expect(menuKeys(second.actionMenuItems)).toEqual(['rename', 'make-root', 'delete']);
    expect([root.canDelete, root.onDelete, second.canDelete]).toEqual([false, undefined, true]);

    await second.onRename?.('common.yaml');
    expect(calls.renameSpecFile).toHaveBeenCalledWith('spc00001', other, 'common.yaml');
    const makeRoot = second.actionMenuItems?.[1];
    if (makeRoot && 'onClick' in makeRoot) makeRoot.onClick?.({} as never);
    expect(calls.makeSpecRootFile).toHaveBeenCalledWith('spc00001', 'fil00002');
    second.onDelete?.();
    expect(calls.confirmDelete).toHaveBeenCalledWith('shared.yaml', expect.any(Function));
    expect(calls.deleteSpecFile).toHaveBeenCalledWith('spc00001', 'fil00002');

    root.onOpen?.();
    expect(takeSpecEditorCommand('spc00001')).toEqual({
      kind: 'reveal',
      outlineKey: 'file:fil00001',
      fromRows: true,
    });
  });

  it('the filter keeps a spec by its name with every row, or by a part’s name with that part alone', () => {
    const billing = makeSpec({
      uid: 'spc00002',
      name: 'Billing API',
      files: [
        { ...ROOT, content: "openapi: '3.1.0'\npaths:\n  /charges:\n    post:\n      summary: Refund a charge\n" },
      ],
    });
    const specs = [makeSpec(), billing];

    expect(nodesOf(specs, { filterText: 'refund' }).nodes.map((node) => node.label)).toEqual([
      'Billing API',
      'Paths / Endpoints',
      '/charges',
      'Refund a charge',
    ]);
    expect(nodesOf(specs, { filterText: 'noteinput' }).nodes.map((node) => node.label)).toEqual([
      'Notes API',
      'Components',
      'Schemas',
      'NoteInput',
    ]);
    // A group's label is structure: "paths" names no part of either spec.
    expect(nodesOf(specs, { filterText: 'paths' }).nodes).toEqual([]);
    expect(nodesOf(specs, { filterText: 'billing' }).nodes.map((node) => node.label)).toEqual([
      'Billing API',
      'Servers',
      'Paths / Endpoints',
      '/charges',
      'Refund a charge',
      'Components',
      'Schemas',
      'Security Schemes',
      'Tags',
      'Security',
      'Files',
      'index.yaml',
    ]);
    expect(nodesOf(specs, { filterText: 'orders' }).nodes).toEqual([]);
  });

  it('the other formats draw the same rows: a call’s shape in the tag column, a field’s type at the row’s end', () => {
    const proto = makeSpec({
      format: 'protobuf',
      files: [{ ...ROOT, fileName: 'index.proto', content: PROTO3_SCAFFOLD }],
    });
    const protoRows = nodesOf([proto], { filterText: 'notes' }).nodes;
    expect(protoRows.filter((node) => node.depth === 1).map((node) => node.label)).toContain('Services');
    render(<span>{protoRows.map((node) => node.icon)}</span>);
    expect(screen.getAllByTestId('spec-outline-rpc-unary')[0].getAttribute('title')).toBe('Unary');
    cleanup();

    const graphql = makeSpec({
      format: 'graphql',
      files: [{ ...ROOT, fileName: 'index.graphql', content: GRAPHQL_SDL_SCAFFOLD }],
    });
    const { nodes } = nodesOf([graphql], { expanded: [SPEC_ID, rowId('query')] });
    const field = nodes.find((node) => node.parentId === rowId('query'));
    expect(field && textOf(field.badge)).toMatch(/\S/);
  });

  it('a part’s row id holds no character that would end a quoted attribute selector', () => {
    const id = specOutlineNodeId('spc00001', 'tag:say "hi" \\ 100%');
    expect(id).toBe('spec-spc00001:tag:say %22hi%22 %5c 100%25');
    expect(() => document.querySelector(`[data-item-id="${id}"]`)).not.toThrow();
  });
});

describe('what a spec feeds, at its row’s end', () => {
  const asyncapi = (content: string) => makeSpec({ format: 'asyncapi', files: [{ ...ROOT, content }] });
  /** The words at the end of the first spec's row, each with the name it carries at a hover. */
  const endOf = (specs: Spec[], options: Parameters<typeof nodesOf>[1] = {}): Array<[string | null, string | null]> => {
    const { container, unmount } = render(<span>{nodesOf(specs, options).nodes[0].badge}</span>);
    const read = [...container.querySelectorAll('.rules-sidebar-item-badge > span')].map(
      (part): [string | null, string | null] => [part.textContent, part.getAttribute('title')],
    );
    unmount();
    return read;
  };

  it('an OpenAPI, Protobuf or GraphQL spec says its one kind by its format, and its text is not read for it', () => {
    const build = vi.spyOn(specValidation, 'buildSpecOutlineGroups');
    expect(endOf([makeSpec()])).toEqual([['HTTP', 'HTTP']]);
    expect(endOf([makeSpec({ format: 'openapi-3.0' })])).toEqual([['HTTP', 'HTTP']]);
    expect(endOf([makeSpec({ format: 'protobuf', files: [{ ...ROOT, content: PROTO3_SCAFFOLD }] })])).toEqual([
      ['gRPC', 'gRPC'],
    ]);
    expect(endOf([makeSpec({ format: 'graphql', files: [{ ...ROOT, content: GRAPHQL_SDL_SCAFFOLD }] })])).toEqual([
      ['GQL', 'GraphQL'],
    ]);
    expect(build).not.toHaveBeenCalled();
  });

  it('an AsyncAPI spec says what its servers speak: WebSocket, MQTT, both, or nothing', () => {
    expect(endOf([asyncapi(ASYNCAPI_30_WEBSOCKET_SCAFFOLD)])).toEqual([['WS', 'WebSocket']]);
    expect(endOf([asyncapi(ASYNCAPI_30_MQTT_SCAFFOLD)])).toEqual([['MQTT', 'MQTT']]);
    const both = ASYNCAPI_30_WEBSOCKET_SCAFFOLD.replace('protocol: ws\n', 'protocol: secure-mqtt\n');
    expect(endOf([asyncapi(both)])).toEqual([
      ['WS', 'WebSocket'],
      ['MQTT', 'MQTT'],
    ]);
    const kafka = ASYNCAPI_30_WEBSOCKET_SCAFFOLD.replace('protocol: wss', 'protocol: kafka').replace(
      'protocol: ws\n',
      'protocol: kafka-secure\n',
    );
    expect(endOf([asyncapi(kafka)])).toEqual([]);
    expect(endOf([asyncapi('asyncapi: 3.0.0\ninfo:\n  title: No servers\n')])).toEqual([]);
    expect(endOf([asyncapi('asyncapi: [3.0.0')])).toEqual([]);
    // A 2.x document names its servers' protocols the same way.
    const older =
      "asyncapi: '2.6.0'\ninfo:\n  title: Older\nservers:\n  main:\n    url: ws.openheaders.io\n    protocol: wss\n";
    expect(endOf([asyncapi(older)])).toEqual([['WS', 'WebSocket']]);
  });

  it('a folded AsyncAPI spec is read once per text for it, and not at all while the Specs section is folded', () => {
    const build = vi.spyOn(specValidation, 'buildSpecOutlineGroups');
    const spec = asyncapi(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    // A folded section has no rows, so no text is read for one.
    expect(nodesOf([spec], { sectionOpen: false }).nodes).toEqual([]);
    expect(build).not.toHaveBeenCalled();

    const { result, rerender } = renderHook(
      ({ specs }) =>
        useSpecTree(
          {
            offers: EVERY_ROW_CONTROL.specs,
            specs,
            sectionOpen: true,
            outlineOf: useSpecOutlines(specs),
            driftedSpecUids: new Set(),
            filterText: '',
            isExpandedKey: () => false,
          },
          {
            toggleExpand: vi.fn(),
            setRenamingId: vi.fn(),
            confirmDelete: vi.fn(),
            renameSpec: vi.fn(),
            deleteSpec: vi.fn(),
            renameSpecFile: vi.fn(),
            makeSpecRootFile: vi.fn(),
            deleteSpecFile: vi.fn(),
          },
        ),
      { initialProps: { specs: [spec] } },
    );
    expect(textOf(facesOf(result.current)[0].badge)).toBe('WS');
    expect(build).toHaveBeenCalledTimes(1);
    // The same text under a new list is not read again.
    rerender({ specs: [{ ...spec, name: 'Renamed' }] });
    expect(textOf(facesOf(result.current)[0].badge)).toBe('WS');
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('an open tab’s text says it before the saved one', () => {
    const spec = asyncapi(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    const groups = specValidation.buildSpecOutlineGroups(ASYNCAPI_30_MQTT_SCAFFOLD, 'asyncapi') ?? [];
    publishSpecLiveOutline('spc00001', { ...liveOutline(groups, 'yaml'), format: 'asyncapi' });
    expect(endOf([spec])).toEqual([['MQTT', 'MQTT']]);
  });

  it('a spec whose tab holds unsaved work ends with the unsaved dot, and one that holds none does not', () => {
    const dotsOf = (dirty: string[]): number => {
      const [node] = nodesOf([makeSpec()], { dirty }).nodes;
      const { container, unmount } = render(<span>{node.badge}</span>);
      const dots = container.querySelectorAll('[aria-label]').length;
      unmount();
      return dots;
    };
    expect(dotsOf([])).toBe(0);
    expect(dotsOf(['spc00001'])).toBe(1);
  });

  it('a spec whose collection has moved on says so first, then what it feeds', () => {
    expect(endOf([makeSpec()], { drifted: ['spc00001'] })).toEqual([
      // A row's word is said whole on hover, as every sidebar row's is.
      ['changed', 'changed'],
      ['HTTP', 'HTTP'],
    ]);
  });
});

describe('where the outline is read from', () => {
  it('parses the saved text only for a spec that is asked for, and once per text', () => {
    const build = vi.spyOn(specValidation, 'buildSpecOutlineGroups');
    const spec = makeSpec();
    const { result, rerender } = renderHook(({ specs }) => useSpecOutlines(specs), { initialProps: { specs: [spec] } });
    expect(build).not.toHaveBeenCalled();

    const first = result.current(spec);
    expect(first?.map((group) => group.key)).toEqual(['servers', 'paths', 'components', 'tags', 'security']);
    expect(result.current(spec)).toBe(first);
    expect(build).toHaveBeenCalledTimes(1);

    // The same text under a new list: still held.
    const same = { ...spec, name: 'Renamed' };
    rerender({ specs: [same] });
    expect(result.current(same)).toBe(first);
    expect(build).toHaveBeenCalledTimes(1);

    const edited = { ...spec, files: [{ ...ROOT, content: "openapi: '3.1.0'\npaths: {}\n" }] };
    rerender({ specs: [edited] });
    expect(result.current(edited)).not.toBe(first);
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('an open tab’s outline stands before the saved text, and the saved text returns when the tab closes', () => {
    const spec = makeSpec();
    const { result } = renderHook(() => useSpecOutlines([spec]));
    const saved = result.current(spec);
    const before = result.current;

    const live = [{ key: 'paths', label: 'paths', kind: 'group' as const, offset: 0, children: [] }];
    act(() => publishSpecLiveOutline('spc00001', liveOutline(live, 'yaml')));
    expect(result.current).not.toBe(before);
    expect(result.current(spec)).toBe(live);

    act(() => retractSpecLiveOutline('spc00001'));
    expect(result.current(spec)).toBe(saved);
  });

  it('a text that does not parse reads as no outline: the spec keeps its Files rows', () => {
    const broken = makeSpec({ files: [{ ...ROOT, content: 'openapi: [' }] });
    const { nodes } = nodesOf([broken], { expanded: [SPEC_ID] });
    expect(nodes.map((node) => node.label)).toEqual(['Notes API', 'Files']);
  });
});

describe('a command to a spec’s tab', () => {
  it('parks until taken, once; a later one for the same spec replaces it; a listener hears its own spec only', () => {
    const heard = vi.fn();
    const stop = subscribeSpecEditorCommands('spc00001', heard);

    postSpecEditorCommand('spc00002', { kind: 'reveal', outlineKey: 'paths' });
    expect(heard).not.toHaveBeenCalled();
    postSpecEditorCommand('spc00001', { kind: 'reveal', outlineKey: 'paths' });
    postSpecEditorCommand('spc00001', { kind: 'insert', target: { kind: 'tag' } });
    expect(heard).toHaveBeenCalledTimes(2);

    expect(takeSpecEditorCommand('spc00001')).toEqual({ kind: 'insert', target: { kind: 'tag' } });
    expect(takeSpecEditorCommand('spc00001')).toBeNull();
    expect(takeSpecEditorCommand('spc00002')).toEqual({ kind: 'reveal', outlineKey: 'paths' });

    stop();
    postSpecEditorCommand('spc00001', { kind: 'reveal', outlineKey: 'tags' });
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('a key resolves against the outline it is asked of: a part’s span, the top for a file, nothing for a part not there', () => {
    const groups = specValidation.buildSpecOutlineGroups(OPENAPI_31_SCAFFOLD, 'openapi-3.1');
    const span = findSpecOutlineSpan(groups, 'operation:/notes/{noteId}:delete');
    expect(span).not.toBeNull();
    if (span === null || span.end === undefined) throw new Error('no span');
    const text = OPENAPI_31_SCAFFOLD.slice(span.offset, span.end);
    expect(text.startsWith('delete:')).toBe(true);
    expect(text).toContain('summary: Delete a note');

    expect(findSpecOutlineSpan(groups, 'file:fil00001')).toEqual({ offset: 0 });
    expect(findSpecOutlineSpan(null, 'file:fil00001')).toEqual({ offset: 0 });
    expect(findSpecOutlineSpan(groups, 'operation:/gone:get')).toBeNull();
    expect(findSpecOutlineSpan(null, 'paths')).toBeNull();
  });
});

describe('Expand All and Collapse All', () => {
  it('a spec’s rows that open are its own, each part that holds parts, and Files', () => {
    const spec = makeSpec();
    const groups = specValidation.buildSpecOutlineGroups(OPENAPI_31_SCAFFOLD, 'openapi-3.1');
    expect(new Set(specExpandableRowIds(spec, groups))).toEqual(
      new Set([
        SPEC_ID,
        rowId('files'),
        rowId('servers'),
        rowId('tags'),
        rowId('paths'),
        rowId('path:/notes'),
        rowId('path:/notes/{noteId}'),
        rowId('components'),
        rowId('components:schemas'),
        rowId('components:securitySchemes'),
        rowId('security'),
      ]),
    );
    expect(specExpandableRowIds(makeSpec({ files: [] }), null)).toEqual([]);
  });

  it('a spec’s rows belong to the API Requests view: its Collapse All closes them, another view’s leaves them', () => {
    const open = new Set([SPEC_ID, rowId('paths'), 'col-abc']);
    expect(replaceOwnedKeys(open, new Set(), 'api-requests')).toEqual(new Set(['col-abc']));
    expect(replaceOwnedKeys(open, new Set(), 'http-rules')).toEqual(new Set([SPEC_ID, rowId('paths')]));
  });
});

describe('the row of the part a spec tab says the sidebar marks', () => {
  const marks = new Map([['spc00001', ['paths', 'path:/notes', 'operation:/notes:get']]]);
  const rowsWith = (expanded: string[]) => nodesOf([makeSpec()], { expanded }).nodes;

  it('is the innermost row of the part that shows; a closed row stands for what it holds', () => {
    const open = rowsWith([SPEC_ID, rowId('paths'), rowId('path:/notes')]);
    expect(specMarkedRowId(SPEC_ID, marks, open)).toBe(rowId('operation:/notes:get'));
    expect(specMarkedRowId(SPEC_ID, marks, rowsWith([SPEC_ID, rowId('paths')]))).toBe(rowId('path:/notes'));
    expect(specMarkedRowId(SPEC_ID, marks, rowsWith([SPEC_ID]))).toBe(rowId('paths'));
  });

  it('is none while the spec’s own row is closed, above every part, and for a tab that is not the spec’s', () => {
    const open = rowsWith([SPEC_ID, rowId('paths')]);
    expect(specMarkedRowId(SPEC_ID, marks, rowsWith([]))).toBeNull();
    expect(specMarkedRowId(SPEC_ID, new Map([['spc00001', []]]), open)).toBeNull();
    expect(specMarkedRowId(SPEC_ID, new Map(), open)).toBeNull();
    expect(specMarkedRowId('request-req00001', marks, open)).toBeNull();
    expect(specMarkedRowId(null, marks, open)).toBeNull();
  });

  it('the sidebar selects it in the place of the spec’s own row, asks for it to be brought into view, and hands the selection back', () => {
    const listed = nodesOf([makeSpec()], { expanded: [SPEC_ID, rowId('paths')] });
    const reveal = createRowReveal();
    const interaction = (alwaysSelectOpened: boolean) =>
      renderHook(() =>
        useSidebarInteraction({
          allFlatItems: listed.rows,
          faces: listed.faces,
          activeTabId: SPEC_ID,
          view: 'api-requests',
          filterText: '',
          alwaysSelectOpened,
          openWithSingleClick: true,
          openCollectionsWithSingleClick: true,
          openFoldersWithSingleClick: true,
          isExpandedKey: () => false,
          localCollectionTrees: [],
          templateCollectionTrees: [],
          requestCollectionTrees: [],
          containerRef: { current: null },
          reveal,
          toggleExpand: vi.fn(),
          setRenamingId: vi.fn(),
          setExpandedKeys: vi.fn(),
          setSectionsExpanded: vi.fn(),
        }),
      ).result;

    const result = interaction(true);
    expect(result.current.isSelected(SPEC_ID)).toBe(true);

    act(() => publishSpecLiveMark('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']));
    expect(result.current.isSelected(rowId('path:/notes'))).toBe(true);
    expect(reveal.read()).toEqual({ id: rowId('path:/notes') });
    expect(result.current.isSelected(SPEC_ID)).toBe(false);
    expect(result.current.isSelected(rowId('paths'))).toBe(false);

    act(() => publishSpecLiveMark('spc00001', []));
    expect(result.current.isSelected(SPEC_ID)).toBe(true);

    act(() => publishSpecLiveMark('spc00001', ['paths']));
    expect(result.current.isSelected(rowId('paths'))).toBe(true);
    act(() => retractSpecLiveCaret('spc00001'));
    expect(result.current.isSelected(SPEC_ID)).toBe(true);

    act(() => publishSpecLiveMark('spc00001', ['paths']));
    expect(interaction(false).current.isSelected(rowId('paths'))).toBe(false);
  });

  it('a caret the tab says alone moves no selection: the row marked stays, and the spec’s own row before any mark', () => {
    const listed = nodesOf([makeSpec()], { expanded: [SPEC_ID, rowId('paths')] });
    const reveal = createRowReveal();
    const { result } = renderHook(() =>
      useSidebarInteraction({
        allFlatItems: listed.rows,
        faces: listed.faces,
        activeTabId: SPEC_ID,
        view: 'api-requests',
        filterText: '',
        alwaysSelectOpened: true,
        openWithSingleClick: true,
        openCollectionsWithSingleClick: true,
        openFoldersWithSingleClick: true,
        isExpandedKey: () => false,
        localCollectionTrees: [],
        templateCollectionTrees: [],
        requestCollectionTrees: [],
        containerRef: { current: null },
        reveal,
        toggleExpand: vi.fn(),
        setRenamingId: vi.fn(),
        setExpandedKeys: vi.fn(),
        setSectionsExpanded: vi.fn(),
      }),
    );

    act(() => publishSpecLiveCaret('spc00001', ['paths', 'path:/notes']));
    expect(result.current.isSelected(SPEC_ID)).toBe(true);
    expect(reveal.read()).toBeNull();

    act(() => publishSpecLiveMark('spc00001', ['paths']));
    act(() => publishSpecLiveCaret('spc00001', ['paths', 'path:/notes', 'operation:/notes:get']));
    expect(result.current.isSelected(rowId('paths'))).toBe(true);
    expect(result.current.isSelected(rowId('path:/notes'))).toBe(false);
    expect(reveal.read()).toEqual({ id: rowId('paths') });
  });
});
