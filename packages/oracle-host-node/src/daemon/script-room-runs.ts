/**
 * A host's scripts run in rooms — the node hosts' entry to the
 * host-neutral module (`@openheaders/oracle/live/script-host/room-runs`):
 * the host's side of every run, over the rooms' runs the host opens.
 */

export {
  createRoomScriptRuns,
  type RoomAnswerer,
  type RoomRuns,
  type RoomScriptRuns,
  type RoomScriptRunsDeps,
} from '@openheaders/oracle/live/script-host/room-runs';
