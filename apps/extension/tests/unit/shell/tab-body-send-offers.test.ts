/**
 * The tab body's hand-over to a request's tab, read by a parse of the
 * mount: every request editor the tab body mounts — an HTTP request's,
 * saved or new, and a GraphQL, gRPC, WebSocket and MQTT request's — is
 * handed, as what the workspace's server answers the person for a send,
 * the shell's own answer (`editorOffers.request.sendAtServer`) and
 * nothing worked out on the way.
 */

import { describe, expect, it } from 'vitest';
import { handedByTheTabBody } from '../../helpers/tab-body-mounts';

const THE_SHELLS_ANSWER = 'editorOffers.request.sendAtServer';

describe('the tab body’s mount of a request’s tab', () => {
  it('hands an HTTP request’s tab the shell’s answer, saved or new', () => {
    expect(handedByTheTabBody('RequestEditor', 'maySendAtServer')).toEqual([THE_SHELLS_ANSWER, THE_SHELLS_ANSWER]);
  });

  it.each([
    ['GraphqlRequestEditorTab'],
    ['GrpcRequestEditorTab'],
    ['WebSocketRequestEditorTab'],
    ['MqttRequestEditorTab'],
  ])('hands %s the shell’s answer', (tag) => {
    expect(handedByTheTabBody(tag, 'maySendAtServer')).toEqual([THE_SHELLS_ANSWER]);
  });

  it('is read by a parse that finds both mounts of an HTTP request’s tab', () => {
    expect(handedByTheTabBody('RequestEditor', 'mode')).toEqual([null, null]);
    expect(handedByTheTabBody('RequestEditor', 'workspaceId')).toEqual([
      'editingScopeWorkspaceId',
      'editingScopeWorkspaceId',
    ]);
  });
});
