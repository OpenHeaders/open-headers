/**
 * `useRecordingWindows` + `isRecorded` — the record/stop button modeled as
 * recording intervals. Asserts browser-parity: requests that start while
 * recording is stopped fall in a gap and are dropped, and resuming opens a
 * fresh window rather than back-filling. The switch is read off the
 * intervals: on while one is open.
 */

import { isRecorded, recordingSetTo, useRecordingWindows } from '@openheaders/ui/panel/data/use-recording-windows';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

describe('isRecorded', () => {
  it('is true inside an open or closed window, false in the gap', () => {
    const windows = [
      { startMs: 0, endMs: 100 },
      { startMs: 200, endMs: null },
    ];
    expect(isRecorded(50, windows)).toBe(true); // inside the closed window
    expect(isRecorded(100, windows)).toBe(false); // end is exclusive → gap
    expect(isRecorded(150, windows)).toBe(false); // paused gap
    expect(isRecorded(200, windows)).toBe(true); // start is inclusive
    expect(isRecorded(999, windows)).toBe(true); // open window
  });

  it('is false when there are no windows (recording never started)', () => {
    expect(isRecorded(123, [])).toBe(false);
  });
});

describe('recordingSetTo', () => {
  it('closes the open window at the moment it is stopped, and leaves the closed ones', () => {
    const windows = [
      { startMs: 0, endMs: 100 },
      { startMs: 200, endMs: null },
    ];
    expect(recordingSetTo(windows, false, 300)).toEqual([
      { startMs: 0, endMs: 100 },
      { startMs: 200, endMs: 300 },
    ]);
  });

  it('opens a fresh window at the moment it is started, after the ones it had', () => {
    const windows = [{ startMs: 0, endMs: 100 }];
    expect(recordingSetTo(windows, true, 200)).toEqual([
      { startMs: 0, endMs: 100 },
      { startMs: 200, endMs: null },
    ]);
    expect(recordingSetTo([], true, 200)).toEqual([{ startMs: 200, endMs: null }]);
  });

  it('is the same list where the recorder already stands so', () => {
    const on = [{ startMs: 0, endMs: null }];
    const off = [{ startMs: 0, endMs: 100 }];
    expect(recordingSetTo(on, true, 500)).toBe(on);
    expect(recordingSetTo(off, false, 500)).toBe(off);
  });
});

describe('useRecordingWindows', () => {
  it('records from the start: on, with a window open at 0', () => {
    const { result } = renderHook(() => useRecordingWindows());
    expect(result.current.recording).toBe(true);
    expect(result.current.windows).toEqual([{ startMs: 0, endMs: null }]);
  });

  it('starts off and empty when recording defaults off', () => {
    const { result } = renderHook(() => useRecordingWindows({ defaultRecording: false }));
    expect(result.current.recording).toBe(false);
    expect(result.current.windows).toEqual([]);
  });

  it('closes the open window on stop and opens a fresh one on resume', () => {
    let t = 0;
    const now = () => t;
    const { result } = renderHook(() => useRecordingWindows({ now }));

    // Stop at 1000 → close the open window.
    t = 1000;
    act(() => result.current.setRecording(false));
    expect(result.current.recording).toBe(false);
    expect(result.current.windows).toEqual([{ startMs: 0, endMs: 1000 }]);

    // Resume at 2000 → open a fresh window; the [1000, 2000) gap is unrecorded.
    t = 2000;
    act(() => result.current.setRecording(true));
    expect(result.current.recording).toBe(true);
    expect(result.current.windows).toEqual([
      { startMs: 0, endMs: 1000 },
      { startMs: 2000, endMs: null },
    ]);
    expect(isRecorded(1500, result.current.windows)).toBe(false); // dropped (paused)
    expect(isRecorded(2500, result.current.windows)).toBe(true); // kept (after resume)
  });

  it('set to what it is, keeps its windows and opens no second one', () => {
    let t = 1000;
    const { result } = renderHook(() => useRecordingWindows({ now: () => t }));
    const before = result.current.windows;
    act(() => result.current.setRecording(true));
    expect(result.current.windows).toBe(before);

    act(() => result.current.setRecording(false));
    const stopped = result.current.windows;
    t = 2000;
    act(() => result.current.setRecording(false));
    expect(result.current.windows).toBe(stopped);
    expect(stopped).toEqual([{ startMs: 0, endMs: 1000 }]);
  });

  it('hands out one setter for as long as it is mounted', () => {
    const { result, rerender } = renderHook(({ now }) => useRecordingWindows({ now }), {
      initialProps: { now: () => 1000 },
    });
    const { setRecording } = result.current;
    rerender({ now: () => 2000 });
    expect(result.current.setRecording).toBe(setRecording);
    // The clock read is the one of the latest draw.
    act(() => setRecording(false));
    expect(result.current.windows).toEqual([{ startMs: 0, endMs: 2000 }]);
  });
});
