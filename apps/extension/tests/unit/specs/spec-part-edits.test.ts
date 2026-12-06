/**
 * A part's name written anew — the stretch of the text a spec's page
 * asks its tab to write over.
 *
 * Pins the contract: the part is the one that starts where its outline
 * row says; the key alone is written, quoted where the text needs it,
 * and nothing else of the text moves — not the part's own lines, not a
 * reference to the old name; no plan for no name, the same name, a name
 * its section holds, a place that starts no part, a text that does not
 * parse, a text written in JSON and a format with no page.
 */

import { buildAsyncApiOutline } from '@openheaders/ui/workbench/components/specs/asyncapi-outline';
import { findSpecOutlineSpan } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { planSpecRename } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { ASYNCAPI_30_MQTT_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

const TEXT = ASYNCAPI_30_MQTT_SCAFFOLD;

function placeOf(content: string, outlineKey: string): number {
  const span = findSpecOutlineSpan(buildAsyncApiOutline(content), outlineKey);
  if (span === null) throw new Error(`the outline has no ${outlineKey}`);
  return span.offset;
}

function renamed(content: string, outlineKey: string, name: string): string | null {
  const plan = planSpecRename(content, 'asyncapi', 'yaml', placeOf(content, outlineKey), name);
  return plan === null ? null : content.slice(0, plan.offset) + plan.text + content.slice(plan.end);
}

const keysOf = (content: string, group: number): string[] =>
  (buildAsyncApiOutline(content)?.[group].children ?? []).map((node) => node.key);

describe('another name for a part of a spec’s text', () => {
  it('writes the key alone: the part keeps its lines and its place', () => {
    const [first] = keysOf(TEXT, 0);
    const old = first.slice('server:'.length);
    const next = renamed(TEXT, first, 'broker');
    expect(next).toBe(TEXT.replace(`\n  ${old}:\n`, '\n  broker:\n'));
    expect(keysOf(next ?? '', 0)[0]).toBe('server:broker');
    expect(keysOf(next ?? '', 0).slice(1)).toEqual(keysOf(TEXT, 0).slice(1));
  });

  it('leaves a reference to the old name as it is written', () => {
    const [channel] = keysOf(TEXT, 1);
    const old = channel.slice('channel:'.length);
    expect(TEXT).toContain(`'#/channels/${old}'`);
    const next = renamed(TEXT, channel, 'renamedChannel') ?? '';
    expect(next).toContain(`'#/channels/${old}'`);
    expect(next.length - TEXT.length).toBe('renamedChannel'.length - old.length);
  });

  it('names a reusable part, and a part two sections deep', () => {
    const next = renamed(TEXT, 'message:NoteEvent', 'NoteChanged') ?? '';
    expect(next).toContain('\n    NoteChanged:\n');
    expect(findSpecOutlineSpan(buildAsyncApiOutline(next), 'message:NoteChanged')).not.toBeNull();
  });

  it('quotes a name only where the text needs it, and trims the spaces around one', () => {
    const [first] = keysOf(TEXT, 0);
    expect(renamed(TEXT, first, '  eu west  ')).toContain('\n  eu west:\n');
    expect(renamed(TEXT, first, 'a: b')).toContain("\n  'a: b':\n");
    expect(renamed(TEXT, first, '123')).toContain("\n  '123':\n");
    expect(keysOf(renamed(TEXT, first, 'a: b') ?? '', 0)[0]).toBe('server:a: b');
  });

  it('writes over a quoted name whole', () => {
    const quoted =
      "asyncapi: 3.0.0\ninfo:\n  title: T\n  version: 1.0.0\nservers:\n  'old name':\n    host: a.openheaders.io\n    protocol: ws\n";
    expect(renamed(quoted, 'server:old name', 'fresh')).toBe(quoted.replace("'old name':", 'fresh:'));
  });

  it('has no plan for no name, a name of two lines, the name the part has, or one its section holds', () => {
    const [first, second] = keysOf(TEXT, 0);
    expect(renamed(TEXT, first, '   ')).toBeNull();
    expect(renamed(TEXT, first, 'a\nb')).toBeNull();
    expect(renamed(TEXT, first, first.slice('server:'.length))).toBeNull();
    expect(renamed(TEXT, first, second.slice('server:'.length))).toBeNull();
    // Another section's name is free: a server may be named as a channel is.
    expect(renamed(TEXT, first, keysOf(TEXT, 1)[0].slice('channel:'.length))).not.toBeNull();
  });

  it('has no plan for a place that starts no part, or a text that does not parse', () => {
    const at = placeOf(TEXT, keysOf(TEXT, 0)[0]);
    expect(planSpecRename(TEXT, 'asyncapi', 'yaml', at + 1, 'broker')).toBeNull();
    expect(planSpecRename('asyncapi: [3.0.0', 'asyncapi', 'yaml', 0, 'broker')).toBeNull();
  });

  it('has no plan for a text written in JSON, or for a format with a syntax of its own', () => {
    const at = placeOf(TEXT, keysOf(TEXT, 0)[0]);
    expect(planSpecRename(TEXT, 'asyncapi', 'json', at, 'broker')).toBeNull();
    expect(planSpecRename(TEXT, 'graphql', 'yaml', at, 'broker')).toBeNull();
    expect(planSpecRename(TEXT, 'protobuf', 'yaml', at, 'broker')).toBeNull();
  });
});
