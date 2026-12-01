/**
 * MqttSettingsTab — the request's Settings tab: the shared MQTT rows
 * (`MqttSettingsRows`, the same rows a container's Settings section
 * renders) over the editor draft, on the ANCESTOR PLANE: the
 * inheritable knobs ride the draft tri-state (`undefined` = inherit /
 * the runtime default, an explicit value = the request's own —
 * explicit wins) and pass straight through; only the request-only
 * client id keeps its '' ↔ absent mapping. The rows read their
 * placeholders, a switch's effective state and the "Inherited from …"
 * line off the view the editor derives from the request's ancestry.
 * The saved-baseline plane (`unsaved`, see mqtt-settings-unsaved.ts)
 * passes straight through: the knobs whose draft value differs from
 * the saved request dot salmon, the same keys the rows read. The Runs
 * on row is no knob of the draft: it reads and keeps this device's
 * place through `place`.
 */

import { MQTT_INHERITABLE_SETTING_KEYS } from '@openheaders/core/schemas';
import type React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { OwnExecutionPlace } from '../../execution-place/local-place';
import { type InheritedSettingsView, sliceOf } from '../shared/inherited-settings/inherited-settings';
import type { MqttDraft } from './draft';
import MqttSettingsRows, { type MqttSettingsValue } from './MqttSettingsRows';

interface MqttSettingsTabProps {
  draft: MqttDraft;
  setDraft: Dispatch<SetStateAction<MqttDraft>>;
  /** The request's own place on this device — the Runs on row. */
  place: OwnExecutionPlace;
  v5: boolean;
  /** The ancestor plane — see the rows. */
  inherited?: InheritedSettingsView;
  /** Knobs that differ from the saved request — see the rows. */
  unsaved?: ReadonlySet<string>;
}

/** The draft as the rows' value: the inheritable keys as they are, the
 *  empty request-only client id as absent. */
function valueOf(draft: MqttDraft): MqttSettingsValue {
  return {
    ...sliceOf(draft, MQTT_INHERITABLE_SETTING_KEYS),
    clientId: draft.clientId === '' ? undefined : draft.clientId,
  };
}

const MqttSettingsTab: React.FC<MqttSettingsTabProps> = ({ draft, setDraft, place, v5, inherited, unsaved }) => (
  <MqttSettingsRows
    value={valueOf(draft)}
    onChange={(next) => setDraft((d) => ({ ...d, ...next, clientId: next.clientId ?? '' }))}
    place={place}
    v5={v5}
    inherited={inherited}
    unsaved={unsaved}
  />
);

export default MqttSettingsTab;
