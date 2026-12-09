/**
 * The two device rows that govern a place (Settings › API Requests),
 * defined once: the global "Execution place" a send or a workflow with
 * no pick of its own follows, and "Run requests on a server", this
 * device's consent for a server place. The settings page registers its
 * rows from these, and a host with no settings store reads the stored
 * record through `placeSettingsOf` — so no reader restates a default.
 */

import * as v from 'valibot';
import { EXECUTION_PLACE_ROLES } from '../schemas/request';
import type { ExecutionPlacePreference } from './resolve-execution-place';

interface PlaceSetting<K extends string, T> {
  key: K;
  default: T;
  schema: v.BaseSchema<T, T, v.BaseIssue<unknown>>;
}

export const EXECUTION_PLACE_SETTING: PlaceSetting<'requests.executionPlace', ExecutionPlacePreference> = {
  key: 'requests.executionPlace',
  default: 'auto',
  schema: v.picklist(['auto', ...EXECUTION_PLACE_ROLES]),
};

export const ALLOW_SERVER_EXECUTION_SETTING: PlaceSetting<'requests.allowServerExecution', boolean> = {
  key: 'requests.allowServerExecution',
  default: true,
  schema: v.boolean(),
};

export interface PlaceSettings {
  /** What a send or a workflow with no pick of its own follows. */
  executionPlace: ExecutionPlacePreference;
  /** This device's consent for a server place; false keeps every send off any server. */
  allowServerExecution: boolean;
}

/** The two rows off a stored user-settings record; a value the schema refuses reads as the default. */
export function placeSettingsOf(stored: Readonly<Record<string, unknown>> | undefined): PlaceSettings {
  return {
    executionPlace: storedValue(EXECUTION_PLACE_SETTING, stored),
    allowServerExecution: storedValue(ALLOW_SERVER_EXECUTION_SETTING, stored),
  };
}

function storedValue<T>(setting: PlaceSetting<string, T>, stored: Readonly<Record<string, unknown>> | undefined): T {
  const parsed = v.safeParse(setting.schema, stored?.[setting.key]);
  return parsed.success ? parsed.output : setting.default;
}
