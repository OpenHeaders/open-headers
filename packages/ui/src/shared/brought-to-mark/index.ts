/**
 * The mark of a thing the app has just brought into view — a setting a
 * link led to, a row a jump landed on: an orange border, drawn inside
 * the thing's own box so no scroller clips it, that stands a little
 * over a second and fades. One drawing for every such place; the
 * caller hands the orange its theme pins (`useUiTheme().saveAccent`).
 *
 * The DevTools panel marks its rows by a class and the same drawing in
 * its stylesheet (`dt-brought-to`, `panel-traffic.css`), timed by
 * {@link BROUGHT_TO_MARK_MS}.
 */

/** How long the mark lasts: held, then faded. */
export const BROUGHT_TO_MARK_MS = 1800;

/** The part of that time the border stands whole before it fades. */
const HELD = 0.65;

export function markBroughtTo(element: HTMLElement, color: string): void {
  if (typeof element.animate !== 'function') return;
  const border = { outlineStyle: 'solid', outlineWidth: '2px', outlineOffset: '-2px' };
  element.animate(
    [
      { ...border, outlineColor: color },
      { ...border, outlineColor: color, offset: HELD },
      { ...border, outlineColor: 'transparent' },
    ],
    { duration: BROUGHT_TO_MARK_MS, easing: 'ease-out' },
  );
}
