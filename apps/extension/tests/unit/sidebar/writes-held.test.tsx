/**
 * The sidebar's writers make only the writes the person holds.
 *
 * A view reads the person's standing once and hands each writer the
 * answers for its own writes. A writer handed a no for a write reaches
 * no write client for it, whatever calls it, and one handed a yes
 * writes to the workspace the sidebar shows.
 */

import type { SpecFile } from '@openheaders/core/types';
import { useExampleWrites } from '@openheaders/ui/workbench/components/sidebar/writes/use-example-writes';
import {
  type MockWriteOffers,
  useMockWrites,
} from '@openheaders/ui/workbench/components/sidebar/writes/use-mock-writes';
import { useRuleToggle } from '@openheaders/ui/workbench/components/sidebar/writes/use-rule-toggle';
import {
  type SpecWriteOffers,
  useSpecWrites,
} from '@openheaders/ui/workbench/components/sidebar/writes/use-spec-writes';
import { KIND_STARTERS } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { clients } = vi.hoisted(() => ({
  clients: {
    toggleRule: vi.fn(),
    removeSpecRules: vi.fn(),
    mockCreate: vi.fn(),
    mockUpdate: vi.fn(),
    mockDuplicate: vi.fn(),
    mockDelete: vi.fn(),
    exampleRename: vi.fn(),
    exampleDuplicate: vi.fn(),
    exampleDelete: vi.fn(),
    specCreate: vi.fn(),
    specUpdate: vi.fn(),
    specDelete: vi.fn(),
    specSetFile: vi.fn(),
    specRemoveFile: vi.fn(),
  },
}));

vi.mock('@openheaders/ui/shared/hooks/mutators/useRuleMutator', () => ({
  useRuleMutator: () => ({ toggleRule: clients.toggleRule }),
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useSpecRulesMutator', () => ({
  useSpecRulesMutator: () => ({ remove: clients.removeSpecRules }),
}));
vi.mock('@openheaders/ui/shared/sync/mock-write-client', () => ({
  applyMockCreate: clients.mockCreate,
  applyMockUpdate: clients.mockUpdate,
  applyMockDuplicate: clients.mockDuplicate,
  applyMockDelete: clients.mockDelete,
}));
vi.mock('@openheaders/ui/shared/sync/response-example-write-client', () => ({
  applyResponseExampleRename: clients.exampleRename,
  applyResponseExampleDuplicate: clients.exampleDuplicate,
  applyResponseExampleDelete: clients.exampleDelete,
}));
vi.mock('@openheaders/ui/shared/sync/grpc-response-example-write-client', () => ({
  applyGrpcResponseExampleRename: clients.exampleRename,
  applyGrpcResponseExampleDuplicate: clients.exampleDuplicate,
  applyGrpcResponseExampleDelete: clients.exampleDelete,
}));
vi.mock('@openheaders/ui/shared/sync/ws-response-example-write-client', () => ({
  applyWsResponseExampleRename: clients.exampleRename,
  applyWsResponseExampleDuplicate: clients.exampleDuplicate,
  applyWsResponseExampleDelete: clients.exampleDelete,
}));
vi.mock('@openheaders/ui/shared/sync/mqtt-response-example-write-client', () => ({
  applyMqttResponseExampleRename: clients.exampleRename,
  applyMqttResponseExampleDuplicate: clients.exampleDuplicate,
  applyMqttResponseExampleDelete: clients.exampleDelete,
}));
vi.mock('@openheaders/ui/shared/sync/spec-write-client', () => ({
  applySpecCreate: clients.specCreate,
  applySpecUpdate: clients.specUpdate,
  applySpecDelete: clients.specDelete,
  applySpecSetFile: clients.specSetFile,
  applySpecRemoveFile: clients.specRemoveFile,
}));

const WORKSPACE = { workspaceId: 'ws-1', surfaceId: 'workbench' };
const FILE: SpecFile = { uid: 'file0001', fileName: 'openapi.yaml', content: 'openapi: 3.1.0' };

const NO_MOCK_WRITE: MockWriteOffers = { create: false, rename: false, duplicate: false, remove: false };
const EVERY_MOCK_WRITE: MockWriteOffers = { create: true, rename: true, duplicate: true, remove: true };
const NO_SPEC_WRITE: SpecWriteOffers = {
  create: false,
  spec: { rename: false, remove: false },
  file: { rename: false, makeRoot: false, remove: false },
  rulesFile: { remove: false },
};
const EVERY_SPEC_WRITE: SpecWriteOffers = {
  create: true,
  spec: { rename: true, remove: true },
  file: { rename: true, makeRoot: true, remove: true },
  rulesFile: { remove: true },
};

const calledClients = (): string[] =>
  Object.entries(clients)
    .filter(([, client]) => client.mock.calls.length > 0)
    .map(([name]) => name)
    .sort();

beforeEach(() => {
  for (const client of Object.values(clients)) {
    client.mockReset();
    client.mockResolvedValue({ ok: true });
  }
});
afterEach(cleanup);

describe('the sidebar writers — a write the person does not hold', () => {
  it('a rule is not switched', () => {
    const { result } = renderHook(() => useRuleToggle('ws-1', false));
    result.current('rule0001', true);
    expect(calledClients()).toEqual([]);
  });

  it('a mock is not made, renamed, duplicated or deleted', async () => {
    const { result } = renderHook(() => useMockWrites('ws-1', NO_MOCK_WRITE));
    expect(await result.current.createMock('Mock')).toBeNull();
    await result.current.renameMock('mock0001', 'Renamed');
    await result.current.duplicateMock('mock0001');
    await result.current.deleteMock('mock0001');
    expect(calledClients()).toEqual([]);
  });

  it('a saved response is not renamed, duplicated or deleted, of any of the four kinds', async () => {
    const { result } = renderHook(() => useExampleWrites('ws-1', { rename: false, duplicate: false, remove: false }));
    for (const write of Object.values(result.current)) await write('example1', 'Renamed');
    expect(calledClients()).toEqual([]);
  });

  it('a spec, a file of one and the rules file are not written', async () => {
    const { result } = renderHook(() => useSpecWrites('ws-1', [], NO_SPEC_WRITE));
    expect(await result.current.createSpec('Spec', KIND_STARTERS.http)).toBeNull();
    await result.current.renameSpec('spec0001', 'Renamed');
    await result.current.deleteSpec('spec0001');
    await result.current.renameSpecFile('spec0001', FILE, 'api.yaml');
    await result.current.makeSpecRootFile('spec0001', FILE.uid);
    await result.current.deleteSpecFile('spec0001', FILE.uid);
    result.current.removeRulesFile();
    expect(calledClients()).toEqual([]);
  });

  it('each answer stands for its own write alone', async () => {
    const { result } = renderHook(() => useMockWrites('ws-1', { ...NO_MOCK_WRITE, duplicate: true }));
    await result.current.renameMock('mock0001', 'Renamed');
    await result.current.duplicateMock('mock0001');
    await result.current.deleteMock('mock0001');
    expect(calledClients()).toEqual(['mockDuplicate']);
  });
});

describe('the sidebar writers — a write the person holds', () => {
  it('a rule is switched', () => {
    const { result } = renderHook(() => useRuleToggle('ws-1', true));
    result.current('rule0001', false);
    expect(clients.toggleRule).toHaveBeenCalledWith('rule0001', false);
  });

  it('a mock is written to the shown workspace', async () => {
    const { result } = renderHook(() => useMockWrites('ws-1', EVERY_MOCK_WRITE));
    await result.current.renameMock('mock0001', 'Renamed');
    await result.current.duplicateMock('mock0001');
    await result.current.deleteMock('mock0001');
    expect(clients.mockUpdate).toHaveBeenCalledWith('mock0001', { name: 'Renamed' }, WORKSPACE);
    expect(clients.mockDuplicate).toHaveBeenCalledWith('mock0001', WORKSPACE);
    expect(clients.mockDelete).toHaveBeenCalledWith('mock0001', WORKSPACE);
  });

  it('a saved response of each kind is written', async () => {
    const { result } = renderHook(() => useExampleWrites('ws-1', { rename: true, duplicate: true, remove: true }));
    for (const write of Object.values(result.current)) await write('example1', 'Renamed');
    expect(clients.exampleRename).toHaveBeenCalledTimes(4);
    expect(clients.exampleDuplicate).toHaveBeenCalledTimes(4);
    expect(clients.exampleDelete).toHaveBeenCalledTimes(4);
  });

  it('a spec, a file of one and the rules file are written', async () => {
    const { result } = renderHook(() => useSpecWrites('ws-1', [], EVERY_SPEC_WRITE));
    await result.current.renameSpec('spec0001', 'Renamed');
    await result.current.deleteSpec('spec0001');
    await result.current.renameSpecFile('spec0001', FILE, 'api.yaml');
    await result.current.makeSpecRootFile('spec0001', FILE.uid);
    await result.current.deleteSpecFile('spec0001', FILE.uid);
    result.current.removeRulesFile();
    expect(calledClients()).toEqual(['removeSpecRules', 'specDelete', 'specRemoveFile', 'specSetFile', 'specUpdate']);
  });

  it('nothing is written where no workspace is shown', async () => {
    const { result } = renderHook(() => useMockWrites(null, EVERY_MOCK_WRITE));
    await result.current.renameMock('mock0001', 'Renamed');
    expect(calledClients()).toEqual([]);
  });
});
