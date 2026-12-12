/**
 * `useRecordingWindows` — the record/stop button as a set of "recording
 * on" intervals, so the panel can drop requests that started while
 * recording was stopped (browser-parity: a stopped recorder captures
 * nothing, and resuming does not back-fill the gap).
 *
 * Each toggle edits the interval list: stopping closes the open interval
 * at "now", starting opens a fresh one. A request is shown only if its
 * `startedAtMs` falls inside some interval — `isRecorded`. Recording
 * defaults on, so the first interval opens at 0 (every request qualifies)
 * until the user first stops.
 *
 * The switch is no state beside the intervals: it is on while one of them
 * is open. Together they are one choice of the window
 * (`window-view-choices`) — the intervals are spans of the wall clock, the
 * same for every tab the panel inspects, so a recorder stopped on one tab
 * is stopped on the next, and a tab come back to lists what it recorded.
 *
 * `now` is injectable for deterministic tests; production uses the wall
 * clock, which shares the same epoch as the engine's `startedAtMs`.
 */

import { useCallback, useRef } from 'react';
import { useWindowViewChoice } from './window-view-choices';

export interface RecordingWindow {
  /** Inclusive start (epoch ms). */
  readonly startMs: number;
  /** Exclusive end (epoch ms), or null while still recording. */
  readonly endMs: number | null;
}

/** True when `startedAtMs` falls inside one of the recording windows. */
export function isRecorded(startedAtMs: number, windows: readonly RecordingWindow[]): boolean {
  for (const w of windows) {
    if (startedAtMs >= w.startMs && (w.endMs === null || startedAtMs < w.endMs)) return true;
  }
  return false;
}

const RECORDING_FROM_THE_START: readonly RecordingWindow[] = [{ startMs: 0, endMs: null }];
const NEVER_RECORDED: readonly RecordingWindow[] = [];

function isRecording(windows: readonly RecordingWindow[]): boolean {
  return windows.some((w) => w.endMs === null);
}

/** The windows once the recorder is set on or off at `atMs` — the same list where it already stands so. */
export function recordingSetTo(
  windows: readonly RecordingWindow[],
  recording: boolean,
  atMs: number,
): readonly RecordingWindow[] {
  if (isRecording(windows) === recording) return windows;
  return recording
    ? [...windows, { startMs: atMs, endMs: null }]
    : windows.map((w) => (w.endMs === null ? { startMs: w.startMs, endMs: atMs } : w));
}

export interface UseRecordingWindowsOptions {
  /** Whether the recorder is on until the person first sets it. Defaults to `true`. */
  readonly defaultRecording?: boolean;
  readonly now?: () => number;
}

export interface RecordingWindowsApi {
  readonly recording: boolean;
  setRecording(value: boolean): void;
  readonly windows: readonly RecordingWindow[];
}

export function useRecordingWindows(options: UseRecordingWindowsOptions = {}): RecordingWindowsApi {
  const [windows, setWindows] = useWindowViewChoice(
    'networkRecording',
    (options.defaultRecording ?? true) ? RECORDING_FROM_THE_START : NEVER_RECORDED,
  );
  const nowRef = useRef(options.now ?? Date.now);
  nowRef.current = options.now ?? Date.now;

  const setRecording = useCallback(
    (value: boolean) => setWindows((before) => recordingSetTo(before, value, nowRef.current())),
    [setWindows],
  );

  return { recording: isRecording(windows), setRecording, windows };
}
