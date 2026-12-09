import { describe, expect, it } from 'vitest';
import { parseLiveWorkflow, serializeLiveWorkflow } from '../../src/codec/yaml/live-workflow';
import { makeParsed, mergePatch } from '../../src/schemas/document';
import type { LiveWorkflow } from '../../src/types/live';

const PATH = 'live-workflows/token-wflow001';

const WORKFLOW: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wflow001',
  path: PATH,
  name: 'Token',
  enabled: true,
  published: true,
  refresh: { kind: 'interval', seconds: 300 },
  steps: [{ uid: 'step0001', id: 'login', requestUid: 'reqlogin', captures: [] }],
};

const FILE = `schemaVersion: 5
uid: wflow001
name: Token
enabled: true
published: true
refresh:
  kind: interval
  seconds: 300
steps:
  - uid: step0001
    id: login
    requestUid: reqlogin
    captures: []
`;

describe('workflow.yaml and the schedule pause', () => {
  it('writes a paused workflow as the same bytes as the workflow not paused', () => {
    const written = (workflow: LiveWorkflow): string =>
      serializeLiveWorkflow(mergePatch(makeParsed(workflow, []), () => {}));
    expect(written({ ...WORKFLOW, schedulePausedAt: 1_764_500_000_000 })).toBe(written(WORKFLOW));
    expect(written(WORKFLOW)).not.toContain('schedulePausedAt');
  });

  it('reads no pause from a file that holds the key, and keeps no row of it to write back', () => {
    const parsed = parseLiveWorkflow(`${FILE}schedulePausedAt: 1764500000000\n`, { path: PATH });
    expect(parsed.value).toEqual(WORKFLOW);
    expect(serializeLiveWorkflow(mergePatch(parsed, () => {}))).toBe(FILE);
  });

  it('writes none from an unknown row a parse kept before the key was known', () => {
    const rows = [{ path: '/schedulePausedAt', value: 1_764_500_000_000 }];
    expect(serializeLiveWorkflow(mergePatch(makeParsed(WORKFLOW, rows), () => {}))).toBe(FILE);
  });
});
