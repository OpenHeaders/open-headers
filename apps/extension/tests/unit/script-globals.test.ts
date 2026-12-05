/**
 * Which globals a script is offered: the surface every runtime shares
 * from the moment the language service installs its writer, and the
 * engine room's written over it when a script buffer's editor says its
 * script runs there — and back, when one says it no longer does.
 * Written when the form changes and not otherwise.
 */

import {
  ROOM_GLOBALS_DTS,
  SANDBOX_GLOBALS_DTS,
} from '@openheaders/ui/workbench/components/script-editor/sandbox-globals';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** The seam as a page that has just loaded holds it. */
async function freshPage() {
  return import('@openheaders/ui/workbench/components/monaco/script-globals');
}

beforeEach(() => {
  vi.resetModules();
});

describe("a script's globals, by the room its editor says it runs in", () => {
  it('are the surface every runtime shares as the language service installs its writer', async () => {
    const seam = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    expect(written).toEqual([SANDBOX_GLOBALS_DTS]);
  });

  it('stay that surface for a script that runs elsewhere', async () => {
    const seam = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    seam.declareScriptGlobals(false);
    expect(written).toEqual([SANDBOX_GLOBALS_DTS]);
  });

  it("become the engine room's when an editor says its script runs there", async () => {
    const seam = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    seam.declareScriptGlobals(true);
    expect(written).toEqual([SANDBOX_GLOBALS_DTS, ROOM_GLOBALS_DTS]);
  });

  it('are written once for a form, however many editors say it', async () => {
    const seam = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    seam.declareScriptGlobals(true);
    seam.declareScriptGlobals(true);
    expect(written).toHaveLength(2);
  });

  it('follow a workspace out of the room and back', async () => {
    const seam = await freshPage();
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    seam.declareScriptGlobals(true);
    seam.declareScriptGlobals(false);
    seam.declareScriptGlobals(true);
    expect(written).toEqual([SANDBOX_GLOBALS_DTS, ROOM_GLOBALS_DTS, SANDBOX_GLOBALS_DTS, ROOM_GLOBALS_DTS]);
  });

  it("are the engine room's from the first write where an editor said so before the writer was installed", async () => {
    const seam = await freshPage();
    seam.declareScriptGlobals(true);
    const written: string[] = [];
    seam.installScriptGlobalsWriter((dts) => written.push(dts));
    expect(written).toEqual([ROOM_GLOBALS_DTS]);
  });

  it('change nothing in a build with no language service: no writer was installed', async () => {
    const seam = await freshPage();
    expect(() => seam.declareScriptGlobals(true)).not.toThrow();
  });
});
