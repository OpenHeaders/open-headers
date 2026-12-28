/**
 * Web host capability registrations. Shared `@openheaders/ui` code
 * reads through `@openheaders/core/capabilities` and never knows which
 * shell answered. Anything a plain tab can't do (CDP, surface
 * self-close, DNR nudges) simply isn't registered here, and shared
 * code branches off `hasCapability`.
 */

import { hostBridge } from '@openheaders/core/bridge';
import {
  registerCapability,
  type WorkspaceMembersApi,
  type WorkspaceMembersListResult,
  type WorkspaceMembersMutationResult,
  type WorkspacePublicShareApi,
  type WorkspacePublicShareMutationResult,
  type WorkspacePublicSharePreview,
  type WorkspacePublicShareStatus,
} from '@openheaders/core/capabilities';
import { showTransitionOverlay } from '@/transition-overlay';
import { isPublicView } from './public-view';
import { signOutWeb } from './sign-out';
import { callWireRpc, registerWireRpcChannels } from './wire-rpc';

registerCapability('getActiveWorkspaceId', () => hostBridge.call('getActiveWorkspaceId'));

// External links open a plain new tab; the browser owns session trust.
registerCapability('openExternalUrl', (url) => {
  window.open(url, '_blank', 'noopener');
  return Promise.resolve({ ok: true });
});

// A workflow's schedule is fired by the host that serves this tab — a
// server or the desktop app — whose runner opens a session as it sends a
// call: a workflow with session steps is fired there too, signed in or
// not.
registerCapability('workflowSessionSchedule', () => true);

// The anonymous public viewer (F5b) is a session-less, wire-less
// read-only mount — everything below is a signed-tab affordance (a
// daemon session, wire verbs, remote dispatch) and stays unregistered
// there so shared UI hides it wholesale.
if (isPublicView()) {
  // A workflow's steps go out through the serving daemon, and a public
  // view has no wire to it: every Refresh of a workflow is off with an
  // (i) and the workflow tab offers no Run view.
  registerCapability('workflowRunUnavailable', () => true);
} else {
  // A workflow runs HERE on a press (`tab-workflows-rpc.ts`): the runner,
  // a `listen` step's session and the scripts in this tab, the sockets
  // on the serving daemon — so a workflow with session steps runs too.
  registerCapability('workflowSessionSteps', () => true);

  // A run a person started is stopped here: the tab's runner ends it and
  // writes nothing, and the serving daemon cuts the call in flight.
  registerCapability('workflowRunStop', () => true);

  // Listen, Send and Expect are offered in a step's type selector unless
  // the build opts out (the workflow runs plan, Decisions log, S16 and S88).
  if (__WORKFLOW_SESSION_AUTHORING__) registerCapability('workflowSessionAuthoring', () => true);

  // API requests open their sockets on the connected daemon's Node
  // stack, never in this tab — the request editor's Settings tab shows
  // the Node fact sheet (every node knob applies at the place) and
  // hides browser-only knobs.
  registerCapability('requestRuntime', () => 'node');

  // …and that stack is REMOTE: the serving host's machine makes the
  // egress connection, so the target sees ITS IP and network locale, not
  // this device's. Named by the origin the user typed to reach this tab —
  // the execution-place chip and the response's "Sent from" attribution
  // read it.
  registerCapability('remoteRequestDispatch', () => window.location.host);

  // The HTTP send, the three session Connects and the gRPC Invoke are
  // DELEGATED (the
  // Execution Place plan's Phase W): this tab is the context — it
  // resolves against its own mirrors and its own vault and jar, runs
  // the session's executor — and the serving daemon only opens the
  // socket (`tab-requests-rpc.ts` and `tab-sessions-rpc.ts` over
  // `delegated-wire.ts`). The reader reads "Runs on <place>" as a
  // delegated send with no alternatives, the gRPC call included (the
  // registry and the encode are the tab's; the daemon opens the
  // HTTP/2 session).
  registerCapability('delegatedRequestDispatch', () => true);
  registerCapability('delegatedSessionDispatch', () => true);
  registerCapability('delegatedGrpcDispatch', () => true);

  // A mock's Start honours the tab's one place the same way: the tab
  // reads the mock and resolves its values, and the serving daemon runs
  // it (`tab-mocks-rpc.ts`) — offered where that daemon stated the
  // address its mocks answer at.
  registerCapability('delegatedMockDispatch', () => true);

  // …and the scripts around them run HERE, in the tab's Safe sandbox
  // (`install-script-sandbox.ts`) — Safe alone: a browser tab has no
  // full-Node runtime, so the fact sheet states the posture and never
  // offers a chooser.
  registerCapability('scriptRuntime', () => ['safe']);

  // The server-admin plane — every `oh.daemon.*` admin call forwards up
  // the wire to the serving daemon's gated peer plane, so the
  // admin-status probe has a plane to ask; the daemon answers who the
  // caller is. The public viewer is wire-less and leaves it absent.
  registerCapability('serverAdmin', () => true);

  // The web tab owns an origin-scoped daemon session it can drop on its
  // own — surfaced as the settings-menu "Sign out" item. The overlay
  // paints before the storage clear + reload so the click has instant
  // feedback and the tear-down never shows a frozen frame.
  registerCapability('signOut', () => {
    showTransitionOverlay('Signing out…');
    void signOutWeb();
  });

  // Give up the caller's own grant on a served workspace (QD). The verb
  // runs on the serving daemon as the authenticated peer; on success the
  // daemon's retraction push evicts the workspace from this tab (and the
  // user's other open tabs), so no local removal step follows the call.
  registerWireRpcChannels(['leaveWorkspace']);
  registerCapability('leaveWorkspace', async (workspaceId) => {
    const result = await callWireRpc({ type: 'leaveWorkspace', workspaceId });
    return (result ?? { ok: false }) as { ok: boolean; reason?: string; error?: string };
  });

  // Owner self-service member management (F4). Every verb runs on the
  // serving daemon as the authenticated peer — the daemon gates
  // mutations on the CALLER's owner role and answers refusals in-band;
  // a grant/revoke's live offer/retract push updates the member's open
  // tabs, so the modal only re-lists after a mutation.
  registerWireRpcChannels(['listWorkspaceMembers', 'grantWorkspaceMember', 'revokeWorkspaceMember']);
  const workspaceMembersApi: WorkspaceMembersApi = {
    async list(workspaceId) {
      const result = await callWireRpc({ type: 'listWorkspaceMembers', workspaceId });
      return (result ?? { ok: false }) as WorkspaceMembersListResult;
    },
    async grant(workspaceId, userId, role) {
      const result = await callWireRpc({ type: 'grantWorkspaceMember', workspaceId, userId, role });
      return (result ?? { ok: false }) as WorkspaceMembersMutationResult;
    },
    async revoke(workspaceId, userId) {
      const result = await callWireRpc({ type: 'revokeWorkspaceMember', workspaceId, userId });
      return (result ?? { ok: false }) as WorkspaceMembersMutationResult;
    },
  };
  registerCapability('workspaceMembers', () => workspaceMembersApi);

  // Owner public sharing (F5b). Same posture as the members plane: the
  // daemon owner-gates every verb; publish additionally rides the
  // server's publicWorkspaces switch, and the review preview is
  // computed server-side from the exact projection a publish stores.
  // The copy is read on the address this tab was served from.
  const withAddress = <Answer extends { path?: string }>(answer: Answer): Answer =>
    answer.path === undefined ? answer : { ...answer, address: `${window.location.origin}${answer.path}` };
  registerWireRpcChannels([
    'getWorkspacePublicShare',
    'previewWorkspacePublicShare',
    'publishWorkspacePublicShare',
    'unpublishWorkspacePublicShare',
  ]);
  const workspacePublicShareApi: WorkspacePublicShareApi = {
    async status(workspaceId) {
      const result = await callWireRpc({ type: 'getWorkspacePublicShare', workspaceId });
      return withAddress((result ?? { ok: false }) as WorkspacePublicShareStatus);
    },
    async preview(workspaceId) {
      const result = await callWireRpc({ type: 'previewWorkspacePublicShare', workspaceId });
      return (result ?? { ok: false }) as WorkspacePublicSharePreview;
    },
    async publish(workspaceId) {
      const result = await callWireRpc({ type: 'publishWorkspacePublicShare', workspaceId });
      return withAddress((result ?? { ok: false }) as WorkspacePublicShareMutationResult);
    },
    async unpublish(workspaceId) {
      const result = await callWireRpc({ type: 'unpublishWorkspacePublicShare', workspaceId });
      return (result ?? { ok: false }) as WorkspacePublicShareMutationResult;
    },
  };
  registerCapability('workspacePublicShare', () => workspacePublicShareApi);
}
