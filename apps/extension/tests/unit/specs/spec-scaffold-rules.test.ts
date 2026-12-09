/**
 * The starter texts against the built-in rules — a new OpenAPI spec
 * opens with no finding; a new AsyncAPI spec opens with one note alone,
 * that its version (3.0.0, the one the create menu names) is not the
 * latest. Run through the real engine, as a host's room runs it.
 */

import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
  OPENAPI_31_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

describe('the starter texts and the built-in rules', () => {
  it('the OpenAPI starter keeps every rule', async () => {
    expect((await lintSpecText(OPENAPI_31_SCAFFOLD, 'openapi', null)).findings).toEqual([]);
  });

  it.each([
    ['WebSocket', ASYNCAPI_30_WEBSOCKET_SCAFFOLD],
    ['MQTT', ASYNCAPI_30_MQTT_SCAFFOLD],
  ])('the AsyncAPI %s starter draws the note on its version and nothing else', async (_kind, scaffold) => {
    const { findings } = await lintSpecText(scaffold, 'asyncapi', null);
    expect(findings.map((finding) => [finding.rule, finding.grade])).toEqual([
      ['asyncapi-latest-version', 'information'],
    ]);
  });
});
