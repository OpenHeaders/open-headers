/**
 * What the Audit page calls what a line says, in the person's language.
 * A line whose decision was made by act is named as the Roles and
 * permissions page names that act: its thing and its verb. Any other is
 * named by its capability, where the page has a name for it. A
 * capability, an act or a reason a newer server wrote and this page has
 * no words for reads as the server wrote it. A reason added to the
 * server's list is a type error here until it has its words.
 */

import { type Act, isAct } from '@openheaders/core/identity';
import type { AuditCapabilityDenyReason } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import {
  SERVER_THINGS,
  serverActsOf,
  WORKSPACE_THINGS,
  workspaceActsOf,
} from '../../../settings/components/roles/role-things';
import { ACT_VERB, SERVER_THING_NAME, WORKSPACE_THING_NAME } from '../../../settings/components/roles/role-words';
import type { DotTone } from '../filter-marks';
import type { AuditLine, AuditOutcome } from './audit-line';

/** The capabilities the page has a name for, in the order the Event filter offers them. */
export const CAPABILITY_NAMES: ReadonlyArray<{ capability: string; name: MessageKey }> = [
  { capability: 'daemon.admission', name: 'workbench.serverAdmin.audit.capAdmission' },
  { capability: 'daemon.admin', name: 'workbench.serverAdmin.audit.capAdminPlane' },
  { capability: 'daemon.operator', name: 'workbench.serverAdmin.audit.capOperatorPlane' },
  { capability: 'daemon.sso-grant', name: 'workbench.serverAdmin.audit.capSsoGrant' },
  { capability: 'daemon.sso-revoke', name: 'workbench.serverAdmin.audit.capSsoRevoke' },
  { capability: 'daemon.sso-admin', name: 'workbench.serverAdmin.audit.capSsoAdmin' },
  { capability: 'daemon.device-login', name: 'workbench.serverAdmin.audit.capDeviceLogin' },
  { capability: 'workspace.read', name: 'workbench.serverAdmin.audit.capWorkspaceRead' },
  { capability: 'workspace.write', name: 'workbench.serverAdmin.audit.capWorkspaceWrite' },
  { capability: 'workspace.list', name: 'workbench.serverAdmin.audit.capWorkspaceList' },
];

export const OUTCOME_WORDS: Readonly<Record<AuditOutcome, MessageKey>> = {
  allow: 'workbench.serverAdmin.audit.outcomeAllowed',
  deny: 'workbench.serverAdmin.audit.outcomeDenied',
};

/** The tone of an outcome's dot, in the Outcome column and its funnel. */
export const OUTCOME_TONE: Readonly<Record<AuditOutcome, DotTone>> = { allow: 'success', deny: 'error' };

const REASON_WORDS: Readonly<Record<AuditCapabilityDenyReason, MessageKey>> = {
  'no-current-user': 'workbench.serverAdmin.audit.reasonNoCurrentUser',
  'workspace-id-required': 'workbench.serverAdmin.audit.reasonWorkspaceIdRequired',
  'no-workspace-role-assignment': 'workbench.serverAdmin.audit.reasonNoWorkspaceRole',
  'insufficient-workspace-role': 'workbench.serverAdmin.audit.reasonInsufficientRole',
  'workspace-create-not-granted': 'workbench.serverAdmin.audit.reasonWorkspaceCreateNotGranted',
  'not-daemon-admin': 'workbench.serverAdmin.audit.reasonNotAdmin',
  'not-daemon-operator': 'workbench.serverAdmin.audit.reasonNotOperator',
  'unknown-capability': 'workbench.serverAdmin.audit.reasonUnknownCapability',
  'auth-required': 'workbench.serverAdmin.audit.reasonAuthRequired',
  'seat-limit-reached': 'workbench.serverAdmin.audit.reasonSeatLimit',
  'service-limit-reached': 'workbench.serverAdmin.audit.reasonServiceLimit',
  'personal-seats-disabled': 'workbench.serverAdmin.audit.reasonPersonalSeatsDisabled',
  'personal-license-invalid': 'workbench.serverAdmin.audit.reasonPersonalLicenseInvalid',
  'personal-license-identity-mismatch': 'workbench.serverAdmin.audit.reasonPersonalLicenseMismatch',
  'personal-license-no-identity': 'workbench.serverAdmin.audit.reasonPersonalLicenseNoIdentity',
};

const REASONS = Object.keys(REASON_WORDS) as AuditCapabilityDenyReason[];

/** The name of the thing an act is about, as the Roles and permissions page has it. */
function thingName(act: Act): MessageKey | undefined {
  const ofWorkspace = WORKSPACE_THINGS.find((thing) => workspaceActsOf(thing).some((each) => each === act));
  if (ofWorkspace !== undefined) return WORKSPACE_THING_NAME[ofWorkspace];
  const ofServer = SERVER_THINGS.find((thing) => serverActsOf(thing).some((each) => each === act));
  return ofServer === undefined ? undefined : SERVER_THING_NAME[ofServer];
}

/** What the page calls an act, as "Requests · send"; none for an act it has no thing for. */
function actName(act: Act, t: Translate): string | undefined {
  const thing = thingName(act);
  return thing === undefined ? undefined : `${t(thing)} · ${t(ACT_VERB[act])}`;
}

/** Every act the page has a name for, with that name. */
export function actNames(t: Translate): ReadonlyArray<{ act: Act; name: string }> {
  const acts: readonly Act[] = [...WORKSPACE_THINGS.flatMap(workspaceActsOf), ...SERVER_THINGS.flatMap(serverActsOf)];
  return acts.flatMap((act) => {
    const name = actName(act, t);
    return name === undefined ? [] : [{ act, name }];
  });
}

/** Every reason the page has words for, with those words. */
export function reasonNames(t: Translate): ReadonlyArray<{ reason: AuditCapabilityDenyReason; words: string }> {
  return REASONS.map((reason) => ({ reason, words: t(REASON_WORDS[reason]) }));
}

/** What a line was about: "Requests · send" for an act, "Admission (connect)" for a capability. */
export function eventName(line: AuditLine, t: Translate): string {
  const { act, capability } = line;
  if (act !== undefined) return (isAct(act) ? actName(act, t) : undefined) ?? act;
  const named = CAPABILITY_NAMES.find((each) => each.capability === capability);
  return named === undefined ? capability : t(named.name);
}

/** Why a line was denied, in words; none for a line that gives no reason. */
export function reasonWords(reason: string | undefined, t: Translate): string | null {
  if (reason === undefined) return null;
  const known = REASONS.find((each) => each === reason);
  return known === undefined ? reason : t(REASON_WORDS[known]);
}
