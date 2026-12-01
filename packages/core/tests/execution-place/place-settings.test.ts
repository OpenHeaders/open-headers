/**
 * The two device rows that govern a place, read off a stored
 * user-settings record by their one definition.
 */

import { describe, expect, it } from 'vitest';
import { ALLOW_SERVER_EXECUTION_SETTING, EXECUTION_PLACE_SETTING, placeSettingsOf } from '../../src/execution-place';

describe('placeSettingsOf', () => {
  it('a record that was never written reads as the defaults: Automatic, and a server allowed', () => {
    expect(placeSettingsOf(undefined)).toEqual({ executionPlace: 'auto', allowServerExecution: true });
    expect(placeSettingsOf({})).toEqual({ executionPlace: 'auto', allowServerExecution: true });
  });

  it('reads each stored row, the other settings of the record left alone', () => {
    expect(
      placeSettingsOf({
        'requests.executionPlace': 'desktop-app',
        'requests.allowServerExecution': false,
        'requests.responseBodyCapMB': 5,
      }),
    ).toEqual({ executionPlace: 'desktop-app', allowServerExecution: false });
  });

  it.each(['auto', 'here', 'desktop-app', 'workspace-server'] as const)('keeps the stored place %s', (role) => {
    expect(placeSettingsOf({ 'requests.executionPlace': role }).executionPlace).toBe(role);
  });

  it('a stored value its schema refuses reads as the default, row by row', () => {
    expect(placeSettingsOf({ 'requests.executionPlace': 'the-moon', 'requests.allowServerExecution': false })).toEqual({
      executionPlace: 'auto',
      allowServerExecution: false,
    });
    expect(placeSettingsOf({ 'requests.executionPlace': 'here', 'requests.allowServerExecution': 'no' })).toEqual({
      executionPlace: 'here',
      allowServerExecution: true,
    });
  });

  it('the rows keep the keys their stored values sit under', () => {
    expect(EXECUTION_PLACE_SETTING.key).toBe('requests.executionPlace');
    expect(ALLOW_SERVER_EXECUTION_SETTING.key).toBe('requests.allowServerExecution');
  });
});
