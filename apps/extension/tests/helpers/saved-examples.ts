/**
 * Test fixture — one saved response of each request kind that keeps
 * them, as a create is handed it: everything but the identity the write
 * client mints.
 */

import type {
  GrpcResponseExample,
  MqttResponseExample,
  ResponseExample,
  WsResponseExample,
} from '@openheaders/core/types';

type Unminted<T> = Omit<T, 'uid' | 'path' | 'schemaVersion'>;

const CAPTURED_AT = '2026-12-02T10:00:00.000Z';

export function savedHttpExample(requestUid: string): Unminted<ResponseExample> {
  return {
    requestUid,
    name: 'List users',
    capturedAt: CAPTURED_AT,
    request: {
      method: 'GET',
      url: 'https://api.openheaders.io/users',
      headers: [],
      params: [],
      body: { type: 'none' },
    },
    response: {
      status: 200,
      statusText: 'OK',
      url: 'https://api.openheaders.io/users',
      headers: [],
      body: '[]',
      bodyTruncated: false,
      bodyBytes: 2,
      durationMs: 42,
    },
  };
}

export function savedGrpcExample(grpcRequestUid: string): Unminted<GrpcResponseExample> {
  return {
    grpcRequestUid,
    name: 'GetBook',
    capturedAt: CAPTURED_AT,
    request: {
      url: 'grpc.openheaders.io:443',
      tls: true,
      sslVerification: true,
      method: { service: 'library.v1.Library', rpc: 'GetBook' },
      metadata: [],
      message: '{"name":"books/1"}',
    },
    response: {
      grpcStatus: 0,
      statusSource: 'trailers',
      metadata: [],
      trailers: [],
      messages: [],
      bodyTruncated: false,
      bodyBytes: 0,
      durationMs: 42,
    },
  };
}

export function savedWebSocketExample(websocketRequestUid: string): Unminted<WsResponseExample> {
  return {
    websocketRequestUid,
    name: 'Echo',
    capturedAt: CAPTURED_AT,
    request: {
      url: 'wss://echo.openheaders.io/socket',
      flavor: 'raw',
      subprotocols: [],
      headers: [],
      params: [],
      message: '{"hello":"world"}',
      sslVerification: true,
      timeoutMs: 30_000,
    },
    response: {
      protocol: '',
      extensions: '',
      messages: [],
      droppedMessages: 0,
      close: { code: 1000, reason: '', wasClean: true },
      durationMs: 42,
    },
  };
}

export function savedMqttExample(mqttRequestUid: string): Unminted<MqttResponseExample> {
  return {
    mqttRequestUid,
    name: 'Sensors',
    capturedAt: CAPTURED_AT,
    request: {
      url: 'mqtt://broker.openheaders.io:1883',
      protocolVersion: '5.0',
      topic: 'sensors/1/temperature',
      payload: '{"temp": 21}',
      payloadFormat: 'json',
      qos: 1,
      retain: false,
      topics: [],
      sslVerification: true,
      timeoutMs: 30_000,
    },
    response: {
      connack: { sessionPresent: false, reasonCode: 0 },
      clientId: 'oh-abc123',
      events: [],
      droppedMessages: 0,
      end: { by: 'client' },
      durationMs: 42,
    },
  };
}
