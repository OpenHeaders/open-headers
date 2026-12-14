// @vitest-environment jsdom
/**
 * A spec's mark on its tab.
 *
 * Pins:
 *   - the tab leads with its format's word and version, as its sidebar
 *     row does, for every format — at the mark's own width, with no
 *     hover title of its own;
 *   - the version is the one the spec's text declares: its saved text's,
 *     and its open tab's while it has one;
 *   - until the shown workspace's specs are read, and for a spec they
 *     do not hold, the tab draws the file glyph;
 *   - the mark follows the spec when it is saved in another version.
 */

import { getHostBridge, type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { SPEC_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Spec, SpecFormat } from '@openheaders/core/types';
import {
  disposeAllSpecSyncMirrors,
  getSpecSyncMirrorForWorkspace,
} from '@openheaders/ui/context/mirrors/spec-sync-mirror';
import {
  __resetSpecLiveOutlinesForTests,
  publishSpecLiveOutline,
  retractSpecLiveOutline,
} from '@openheaders/ui/workbench/components/specs/spec-live-outline';
import { tabIcon } from '@openheaders/ui/workbench/components/tabbar/tab-format';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const WS = 'ws-1';
const FORMATS: readonly SpecFormat[] = ['openapi-3.1', 'openapi-3.0', 'protobuf', 'asyncapi', 'graphql'];

function makeSpec(overrides: Partial<Spec> = {}): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/notes-spc00001',
    name: 'Notes API',
    format: 'openapi-3.1',
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content: '' }],
    ...overrides,
  };
}

/** A spec whose saved text is `content`. */
const written = (format: SpecFormat, content: string, uid = 'spc00001'): Spec =>
  makeSpec({ uid, format, files: [{ uid: 'fil00001', fileName: 'index.yaml', content }] });

const tabOf = (specUid: string): WorkbenchTab => ({
  id: `spec-${specUid}`,
  label: 'Notes API',
  ruleType: '',
  dirty: false,
  mode: 'spec-edit',
  specUid,
});

/** What the workspace holds, as its host answers the mirror's first read. */
let held: Spec[] = [];
/** The host's voice: a change to one spec, said to the mirror. */
let say: (spec: Spec) => void = () => undefined;
let bridgeBefore: HostBridge | null = null;

beforeEach(() => {
  bridgeBefore = getHostBridge();
  setHostBridge({
    call: async (type: string) =>
      type === 'oh.sync.snapshotSpecs' ? { entries: held.map((spec) => ({ spec, setOrderKeys: {} })) } : {},
    subscribe: (type: string, listener: (event: unknown) => void) => {
      if (type === 'syncBroadcast') {
        say = (spec) =>
          listener({
            envelope: { workspaceId: WS, body: { type: SPEC_ENTITY_TYPE, id: spec.uid } },
            specPostState: { spec, setOrderKeys: {} },
          });
      }
      return () => undefined;
    },
  } as unknown as HostBridge);
});

afterEach(() => {
  cleanup();
  disposeAllSpecSyncMirrors();
  __resetSpecLiveOutlinesForTests();
  if (bridgeBefore !== null) setHostBridge(bridgeBefore);
  held = [];
});

const theSpecsAreRead = () =>
  act(async () => {
    await getSpecSyncMirrorForWorkspace(WS).hydrated;
  });

function drawTabOf(specUid: string): HTMLElement {
  return render(
    <EditingScopeWorkspaceProvider workspaceId={WS}>
      {tabIcon(tabOf(specUid), [], [], new Set<string>())}
    </EditingScopeWorkspaceProvider>,
  ).container;
}

function markOn(tab: HTMLElement) {
  const mark = tab.querySelector<HTMLElement>('[data-testid="spec-format-tag"]');
  if (mark === null) return null;
  return {
    parts: [...mark.children].map((part) => part.textContent),
    title: mark.getAttribute('title'),
    width: mark.style.minWidth,
  };
}

const drawsTheFileGlyph = (tab: HTMLElement): boolean => tab.querySelector('.anticon-file-text') !== null;

describe("a spec's mark on its tab", () => {
  it('is its format’s word and version at its own width, for every format, with no title of its own', async () => {
    held = FORMATS.map((format) => makeSpec({ uid: `spc-${format}`, format }));
    await theSpecsAreRead();

    const marks = FORMATS.map((format) => {
      const tab = drawTabOf(`spc-${format}`);
      return [markOn(tab), drawsTheFileGlyph(tab)];
    });
    expect(marks).toEqual([
      [{ parts: ['OAS', '3.1'], title: null, width: '' }, false],
      [{ parts: ['OAS', '3.0'], title: null, width: '' }, false],
      [{ parts: ['PROTO', '3'], title: null, width: '' }, false],
      [{ parts: ['ASYNC', '3.0'], title: null, width: '' }, false],
      [{ parts: ['GQL'], title: null, width: '' }, false],
    ]);
  });

  it('is the file glyph until the shown workspace’s specs are read, then the format’s', async () => {
    held = [makeSpec({ format: 'asyncapi' })];
    const tab = drawTabOf('spc00001');
    expect([markOn(tab), drawsTheFileGlyph(tab)]).toEqual([null, true]);

    await theSpecsAreRead();
    expect(markOn(tab)?.parts).toEqual(['ASYNC', '3.0']);
    expect(drawsTheFileGlyph(tab)).toBe(false);
  });

  it('stays the file glyph for a spec the workspace does not hold', async () => {
    held = [makeSpec()];
    await theSpecsAreRead();
    const tab = drawTabOf('spc-gone');
    expect([markOn(tab), drawsTheFileGlyph(tab)]).toEqual([null, true]);
  });

  it('says the version the spec’s saved text declares, whatever it was made as', async () => {
    held = [
      written('openapi-3.1', 'openapi: 3.2.0\n', 'spc-a'),
      written('openapi-3.1', 'swagger: "2.0"\n', 'spc-b'),
      written('asyncapi', 'asyncapi: 2.6.0\n', 'spc-c'),
      written('protobuf', 'edition = "2023";\n', 'spc-d'),
    ];
    await theSpecsAreRead();
    expect(['spc-a', 'spc-b', 'spc-c', 'spc-d'].map((uid) => markOn(drawTabOf(uid))?.parts)).toEqual([
      ['OAS', '3.2'],
      ['OAS', '2.0'],
      ['ASYNC', '2.6'],
      ['PROTO', '2023'],
    ]);
  });

  it('says the version its open tab last read, and the saved text’s once that tab closes', async () => {
    held = [written('openapi-3.1', 'openapi: 3.1.0\n')];
    await theSpecsAreRead();
    const tab = drawTabOf('spc00001');
    expect(markOn(tab)?.parts).toEqual(['OAS', '3.1']);

    act(() =>
      publishSpecLiveOutline('spc00001', {
        groups: [],
        syntax: 'yaml',
        format: 'openapi-3.1',
        version: { major: 3, minor: 2, edition: false },
        text: 'openapi: 3.2.0\n',
        behind: false,
      }),
    );
    expect(markOn(tab)?.parts).toEqual(['OAS', '3.2']);

    act(() => retractSpecLiveOutline('spc00001'));
    expect(markOn(tab)?.parts).toEqual(['OAS', '3.1']);
  });

  it('follows the spec when it is saved in another version', async () => {
    held = [written('openapi-3.0', 'openapi: 3.0.3\n')];
    await theSpecsAreRead();
    const tab = drawTabOf('spc00001');
    expect(markOn(tab)?.parts).toEqual(['OAS', '3.0']);

    act(() => say(written('openapi-3.0', 'openapi: 3.1.0\n')));
    expect(markOn(tab)?.parts).toEqual(['OAS', '3.1']);
  });
});
