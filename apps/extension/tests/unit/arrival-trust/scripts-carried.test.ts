/**
 * How many scripts a trust target carries, read off the trees: a
 * collection's own slots, its folders' and its requests' of every
 * kind, a workspace's the sum; a blank slot is no script.
 */

import { scriptCarriersOf, scriptsCarriedBy } from '@openheaders/ui/workbench/components/arrival-trust/scripts-carried';
import type { TrustTarget } from '@openheaders/ui/workbench/components/arrival-trust/trust-target';
import { describe, expect, it } from 'vitest';
import { folderNode, makeTree, requestNode, sessionNode, websocketNode } from './_trees';

const WS = 'wsshown1';
const collection = (uid: string): TrustTarget => ({ kind: 'collection', workspaceId: WS, uid });
const workspace: TrustTarget = { kind: 'workspace', workspaceId: WS };

describe('scriptsCarriedBy', () => {
  it('counts nothing where nothing carries a script', () => {
    const trees = [makeTree('col00001', [requestNode('req00001')])];
    expect(scriptsCarriedBy(collection('col00001'), trees, scriptCarriersOf([{ uid: 'req00001' }]))).toBe(0);
  });

  it("counts the collection's own slots, of every kind", () => {
    const trees = [
      makeTree('col00001', [], {
        preRequestScript: 'oh.log(1)',
        scripts: { 'grpc-before-invoke': 'oh.log(2)', 'mqtt-on-message': 'oh.log(3)' },
      }),
    ];
    expect(scriptsCarriedBy(collection('col00001'), trees, scriptCarriersOf())).toBe(3);
  });

  it("counts a folder's slots and the requests under it, however deep", () => {
    const trees = [
      makeTree('col00001', [
        requestNode('req00001'),
        folderNode('fld00001', [folderNode('fld00002', [requestNode('req00002')])]),
      ]),
    ];
    const carriers = scriptCarriersOf(
      [{ uid: 'fld00001', postResponseScript: 'oh.log(1)' }, { uid: 'fld00002' }],
      [
        { uid: 'req00001', preRequestScript: 'oh.log(2)', postResponseScript: 'oh.log(3)' },
        { uid: 'req00002', preRequestScript: 'oh.log(4)' },
      ],
    );
    expect(scriptsCarriedBy(collection('col00001'), trees, carriers)).toBe(4);
  });

  it('counts a request of each of the five kinds', () => {
    const trees = [
      makeTree('col00001', [
        requestNode('req00001'),
        sessionNode('graphql-request', 'gql00001'),
        sessionNode('grpc-request', 'grp00001'),
        websocketNode('wsr00001'),
        sessionNode('mqtt-request', 'mqt00001'),
      ]),
    ];
    const carriers = scriptCarriersOf(
      [{ uid: 'req00001', preRequestScript: 'oh.log(1)' }],
      [{ uid: 'gql00001', postResponseScript: 'oh.log(2)' }],
      [{ uid: 'grp00001', scripts: { 'grpc-on-message': 'oh.log(3)' } }],
      [{ uid: 'wsr00001', scripts: { 'ws-before-connect': 'oh.log(4)', 'ws-after-close': 'oh.log(5)' } }],
      [{ uid: 'mqt00001', scripts: { 'mqtt-before-publish': 'oh.log(6)' } }],
    );
    expect(scriptsCarriedBy(collection('col00001'), trees, carriers)).toBe(6);
  });

  it('does not count a blank slot', () => {
    const trees = [makeTree('col00001', [requestNode('req00001')], { preRequestScript: '   ' })];
    const carriers = scriptCarriersOf([{ uid: 'req00001', preRequestScript: '\n', postResponseScript: 'oh.log(1)' }]);
    expect(scriptsCarriedBy(collection('col00001'), trees, carriers)).toBe(1);
  });

  it("counts the target collection alone, and a workspace's as the sum", () => {
    const trees = [
      makeTree('col00001', [requestNode('req00001')], { preRequestScript: 'oh.log(1)' }),
      makeTree('col00002', [requestNode('req00002')]),
    ];
    const carriers = scriptCarriersOf([
      { uid: 'req00001', preRequestScript: 'oh.log(2)' },
      { uid: 'req00002', preRequestScript: 'oh.log(3)', postResponseScript: 'oh.log(4)' },
    ]);
    expect(scriptsCarriedBy(collection('col00001'), trees, carriers)).toBe(2);
    expect(scriptsCarriedBy(collection('col00002'), trees, carriers)).toBe(2);
    expect(scriptsCarriedBy(workspace, trees, carriers)).toBe(4);
  });

  it('counts nothing for a request no tree holds, and for a collection that is not there', () => {
    const trees = [makeTree('col00001', [])];
    const carriers = scriptCarriersOf([{ uid: 'req00009', preRequestScript: 'oh.log(1)' }]);
    expect(scriptsCarriedBy(workspace, trees, carriers)).toBe(0);
    expect(scriptsCarriedBy(collection('col00009'), trees, carriers)).toBe(0);
  });
});
