/**
 * Which globals a script is offered: the surface every runtime shares
 * from the moment the language service installs its writer, and the
 * engine room's written over it at the first editor's mount on a host
 * that declares its scripts run there — read then and not before, once
 * for the page.
 */

import {
  ROOM_GLOBALS_DTS,
  SANDBOX_GLOBALS_DTS,
} from '@openheaders/ui/workbench/components/script-editor/sandbox-globals';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The seam as a page that has just loaded holds it, and the registry that page's host declares into. */
async function freshPage() {
  const { registerCapability } = await import('@openheaders/core/capabilities');
  const seam = await import('@openheaders/ui/workbench/components/monaco/script-globals');
  return { seam, registerCapability };
}

beforeEach(() => {
  vi.resetModules();
});

describe("a script's globals, by where the host's scripts run", () => {
  it('are the surface every runtime shares as the language service installs its writer', async () => {
    const { seam } = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    expect(written).toEqual([SANDBOX_GLOBALS_DTS]);
  });

  it('stay that surface at a mount on a host that declares nothing', async () => {
    const { seam } = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    seam.ensureScriptGlobals();
    expect(written).toEqual([SANDBOX_GLOBALS_DTS]);
  });

  it("become the engine room's at the first mount on a host declared after the writer was installed", async () => {
    const { seam, registerCapability } = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    registerCapability('scriptEngineRoom', () => true);
    seam.ensureScriptGlobals();
    expect(written).toEqual([SANDBOX_GLOBALS_DTS, ROOM_GLOBALS_DTS]);
  });

  it('are written once for the page, however many editors mount', async () => {
    const { seam, registerCapability } = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    registerCapability('scriptEngineRoom', () => true);
    seam.ensureScriptGlobals();
    seam.ensureScriptGlobals();
    expect(written).toHaveLength(2);
  });

  it('stay the shared surface where the host says its scripts do not run in the room', async () => {
    const { seam, registerCapability } = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    registerCapability('scriptEngineRoom', () => false);
    seam.ensureScriptGlobals();
    expect(written).toEqual([SANDBOX_GLOBALS_DTS]);
  });

  it('change nothing in a build with no language service: no writer was installed', async () => {
    const { seam, registerCapability } = await freshPage();
    registerCapability('scriptEngineRoom', () => true);
    expect(() => seam.ensureScriptGlobals()).not.toThrow();
  });
});
