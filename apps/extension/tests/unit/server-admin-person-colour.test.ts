import { personColour, personFill } from '@openheaders/ui/workbench/components/server-admin/person-colour';
import { WORKSPACE_PALETTE } from '@openheaders/ui/workbench/components/workspace/workspace-colors';
import { describe, expect, it } from 'vitest';

describe("a person's colour", () => {
  it('is one of the workspace palette, the same for the same account every time', () => {
    expect(WORKSPACE_PALETTE).toContain(personColour('u-jane'));
    expect(personColour('u-jane')).toBe(personColour('u-jane'));
  });

  it('spreads a directory over the palette rather than one colour', () => {
    const ids = Array.from({ length: 40 }, (_, at) => `u-${at}`);
    expect(new Set(ids.map(personColour)).size).toBeGreaterThan(WORKSPACE_PALETTE.length / 2);
  });

  it('fills a shade darker than the colour, channel by channel', () => {
    const channels = (hex: string): number[] => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
    const colour = channels(personColour('u-jane'));
    const fill = channels(personFill('u-jane'));
    expect(fill).toEqual(colour.map((channel) => Math.round(channel * 0.88)));
  });
});
