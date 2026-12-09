/**
 * Host script capability — the node hosts' entry to the host-neutral
 * registry (`@openheaders/oracle/live/script-host/capability`): the
 * desktop app registers its two brokers, a server run from Node its
 * Safe rooms, and every node dispatch (the workbench Send, the chain
 * and suite runners, the session routes, the peer plane's posture
 * answer) resolves through the same gate the served web tab uses.
 */

export type { ExecuteAsker } from '@openheaders/oracle/live/script-host/asker';
export {
  getHostScriptCapability,
  type HostScriptCapabilities,
  type HostScriptCapability,
  type HostScriptRunOptions,
  type ResolvedScriptRunner,
  readScriptExecutionModeSlot,
  resolveScriptRunner,
  resolveSessionScriptHost,
  scriptSeamsOf,
  setHostScriptCapabilities,
} from '@openheaders/oracle/live/script-host/capability';
