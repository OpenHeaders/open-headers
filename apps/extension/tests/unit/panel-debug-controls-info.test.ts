/**
 * The (i) cards of the toolbar's debug controls — Disable cache, the
 * throttle dropdown, the system overrides — offer the one way to Debug
 * mode on this tab from where it stands: "Resume" while it is paused on
 * the tab, "Enable Debug mode" while it is off, nothing once the tab is
 * controlled. Where the action turns Debug mode on, the card's paragraph
 * also carries the browser's banner — and only there.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import {
  buildCacheInfo,
  buildOverridesInfo,
  buildThrottleInfo,
} from '@openheaders/ui/panel/components/debug-controls-info';
import { describe, expect, it, vi } from 'vitest';

const t: Translate = (key) => key;

describe.each([
  ['Disable cache', buildCacheInfo],
  ['the throttle dropdown', buildThrottleInfo],
  ['the system overrides', buildOverridesInfo],
] as const)('the (i) card of %s', (_name, build) => {
  it('offers Resume on a paused tab, and nothing else', () => {
    const onResume = vi.fn();
    const onEnableDebug = vi.fn();
    const { actions } = build(t, { cdpOwned: false, onEnableDebug, onResume });

    expect(actions).toHaveLength(1);
    expect(actions?.[0]).toMatchObject({ label: 'shared.chrome.debug.resume', primary: true });
    actions?.[0]?.onClick();
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onEnableDebug).not.toHaveBeenCalled();
  });

  it('offers Enable Debug mode while it is off', () => {
    const onEnableDebug = vi.fn();
    const { actions } = build(t, { cdpOwned: false, onEnableDebug });

    expect(actions).toHaveLength(1);
    expect(actions?.[0]).toMatchObject({ label: 'panel.debug.enableDebugMode', primary: true });
    actions?.[0]?.onClick();
    expect(onEnableDebug).toHaveBeenCalledTimes(1);
  });

  it('shows the browser’s banner under its paragraph only where the action turns Debug mode on', () => {
    // With it: the paragraph is no longer the bare sentence.
    expect(typeof build(t, { cdpOwned: false, onEnableDebug: vi.fn() }).description).toBe('object');
    // Resume brings nothing new to say, and neither does a card with no action.
    expect(typeof build(t, { cdpOwned: false, onEnableDebug: vi.fn(), onResume: vi.fn() }).description).toBe('string');
    expect(typeof build(t, { cdpOwned: false }).description).toBe('string');
    expect(typeof build(t, { cdpOwned: true, onEnableDebug: vi.fn() }).description).toBe('string');
  });

  it('offers nothing on a tab out of scope with Debug mode on, or on a controlled tab', () => {
    expect(build(t, { cdpOwned: false }).actions).toBeUndefined();
    expect(build(t, { cdpOwned: true, onResume: vi.fn(), onEnableDebug: vi.fn() }).actions).toBeUndefined();
  });
});
