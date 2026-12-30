// @vitest-environment jsdom
/**
 * The mark of a thing the app has just brought into view
 * (`shared/brought-to-mark`). Pins:
 *   - the mark is an orange border inside the element's own box, in the
 *     colour handed in, held and then faded to nothing, over the one
 *     time every place shares;
 *   - the DevTools panel's stylesheet draws the same mark over the same
 *     time, for both rows it marks by a class;
 *   - an element that cannot be animated is left alone.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BROUGHT_TO_MARK_MS, markBroughtTo } from '@openheaders/ui/shared/brought-to-mark';
import { describe, expect, it, vi } from 'vitest';

const PANEL_STYLES = path.resolve(__dirname, '../../../../packages/ui/src/panel/styles');
const style = (name: string): string => readFileSync(path.join(PANEL_STYLES, name), 'utf8');

describe('the mark of a thing brought into view', () => {
  it('draws an orange border inside the element, held and then faded', () => {
    const element = document.createElement('div');
    const animate = vi.fn();
    element.animate = animate;

    markBroughtTo(element, '#f5722d');

    expect(animate).toHaveBeenCalledTimes(1);
    const [frames, timing] = animate.mock.calls[0] as [Keyframe[], KeyframeAnimationOptions];
    expect(frames.map((frame) => frame.outlineColor)).toEqual(['#f5722d', '#f5722d', 'transparent']);
    for (const frame of frames) {
      expect(frame).toMatchObject({ outlineStyle: 'solid', outlineWidth: '2px', outlineOffset: '-2px' });
    }
    expect(frames[1]?.offset).toBeGreaterThan(0.5);
    expect(timing.duration).toBe(BROUGHT_TO_MARK_MS);
    expect(BROUGHT_TO_MARK_MS).toBe(1800);
  });

  it('is drawn the same by the DevTools panel’s stylesheet, for a request row and a console row', () => {
    const traffic = style('panel-traffic.css');
    const drawing = traffic.slice(traffic.indexOf('@keyframes dt-brought-to'));
    expect(drawing).toContain('outline: 2px solid var(--dt-status-orange);');
    expect(drawing).toContain('outline-offset: -2px;');
    expect(drawing).toContain('outline: 2px solid transparent;');

    const marked = `animation: dt-brought-to ${BROUGHT_TO_MARK_MS}ms ease-out;`;
    expect(traffic).toContain(`.dt-row--flash {\n  ${marked}`);
    expect(style('panel-console.css')).toContain(`.dt-console-row--flash {\n  ${marked}`);
  });

  it('leaves an element that cannot be animated alone', () => {
    const element = document.createElement('div');
    Object.defineProperty(element, 'animate', { value: undefined });

    expect(() => markBroughtTo(element, '#f5722d')).not.toThrow();
  });
});
