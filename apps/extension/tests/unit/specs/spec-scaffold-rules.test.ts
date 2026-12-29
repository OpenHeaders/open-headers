/**
 * The starter texts against the built-in rules — a new OpenAPI spec
 * of any version the create menu offers opens with no finding, and a
 * new AsyncAPI spec of the latest version too; one of an earlier
 * version opens with one note alone, that its version (the one its menu
 * row names) is not the latest. Run through the real engine, as a
 * host's room runs it.
 */

import { lintSpecText } from '@openheaders/spec-rules/engine/lint';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
  ASYNCAPI_31_MQTT_SCAFFOLD,
  ASYNCAPI_31_WEBSOCKET_SCAFFOLD,
  OPENAPI_30_SCAFFOLD,
  OPENAPI_31_SCAFFOLD,
  OPENAPI_32_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import {
  ASYNCAPI_26_MQTT_SCAFFOLD,
  ASYNCAPI_26_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold-asyncapi-26';
import { OPENAPI_20_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold-openapi-20';
import { describe, expect, it } from 'vitest';

describe('the starter texts and the built-in rules', () => {
  it.each([
    ['3.2', OPENAPI_32_SCAFFOLD],
    ['3.1', OPENAPI_31_SCAFFOLD],
    ['3.0', OPENAPI_30_SCAFFOLD],
    ['2.0', OPENAPI_20_SCAFFOLD],
  ])('the OpenAPI %s starter keeps every rule', async (_version, scaffold) => {
    expect((await lintSpecText(scaffold, 'openapi', null)).findings).toEqual([]);
  });

  it.each([
    ['3.1 WebSocket', ASYNCAPI_31_WEBSOCKET_SCAFFOLD],
    ['3.1 MQTT', ASYNCAPI_31_MQTT_SCAFFOLD],
  ])('the AsyncAPI %s starter, of the latest version, keeps every rule', async (_kind, scaffold) => {
    expect((await lintSpecText(scaffold, 'asyncapi', null)).findings).toEqual([]);
  });

  it.each([
    ['3.0 WebSocket', ASYNCAPI_30_WEBSOCKET_SCAFFOLD],
    ['3.0 MQTT', ASYNCAPI_30_MQTT_SCAFFOLD],
    ['2.6 WebSocket', ASYNCAPI_26_WEBSOCKET_SCAFFOLD],
    ['2.6 MQTT', ASYNCAPI_26_MQTT_SCAFFOLD],
  ])('the AsyncAPI %s starter draws the note on its version and nothing else', async (_kind, scaffold) => {
    const { findings } = await lintSpecText(scaffold, 'asyncapi', null);
    expect(findings.map((finding) => [finding.rule, finding.grade])).toEqual([
      ['asyncapi-latest-version', 'information'],
    ]);
  });
});
