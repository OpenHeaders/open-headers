/**
 * The mocks THIS device starts for the devices on its network too (the
 * mocks plan — ruling 6): mock uid → `true`, a record a workspace. It is
 * said of this device's own network, so it is no part of the synced
 * mock; a mock with no entry answers this computer alone.
 */

export type MockOtherDevicesRecord = Record<string, true>;

export function readMockOtherDevices(record: MockOtherDevicesRecord | undefined, mockUid: string): boolean {
  return record?.[mockUid] === true;
}

/** The record with one mock's entry set, or taken out where it answers this computer alone. */
export function withMockOtherDevices(
  record: MockOtherDevicesRecord | undefined,
  mockUid: string,
  otherDevices: boolean,
): MockOtherDevicesRecord {
  const next: MockOtherDevicesRecord = { ...(record ?? {}) };
  if (otherDevices) next[mockUid] = true;
  else delete next[mockUid];
  return next;
}
