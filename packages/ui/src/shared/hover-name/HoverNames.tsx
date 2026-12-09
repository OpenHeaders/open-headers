/**
 * HoverNames — ONE tooltip for every control under a root that names
 * itself with `data-hover-name`.
 *
 * A row's hover actions are drawn for every row of a list, so a tooltip
 * component around each button is paid once a row. Here a button
 * carries its name as an attribute, the root listens once, and the
 * single tooltip is hung from the control under the pointer.
 *
 * The name shows after a short rest, and at once when the pointer moves
 * from one named control to the next. It goes on a press, a scroll,
 * Escape and when the pointer leaves. A name that changes under the
 * pointer (Copy → Copied) shows again with its new word.
 */

import { Tooltip } from 'antd';
import { type RefObject, useEffect, useState } from 'react';

export const HOVER_NAME_ATTRIBUTE = 'data-hover-name';

const NAMED = `[${HOVER_NAME_ATTRIBUTE}]`;
/** How long the pointer rests on a control before its name shows. */
const REST_MS = 120;

interface ShownName {
  /** One per showing — a fresh tooltip is hung each time. */
  id: number;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Props {
  /** The element whose named controls this tooltip serves. */
  rootRef: RefObject<HTMLElement | null>;
}

export function HoverNames({ rootRef }: Props) {
  const [shown, setShown] = useState<ShownName | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let current: HTMLElement | null = null;
    let visible = false;
    let timer: number | undefined;
    let serial = 0;

    const hide = (): void => {
      window.clearTimeout(timer);
      if (!visible) return;
      visible = false;
      setShown(null);
    };
    const show = (el: HTMLElement): void => {
      const name = el.getAttribute(HOVER_NAME_ATTRIBUTE);
      if (!name || !el.isConnected) {
        hide();
        return;
      }
      const box = el.getBoundingClientRect();
      visible = true;
      serial += 1;
      setShown({ id: serial, name, left: box.left, top: box.top, width: box.width, height: box.height });
    };
    // The control under the pointer said a new name: show that one.
    const renamed = new MutationObserver(() => {
      if (current) show(current);
    });
    const leave = (): void => {
      renamed.disconnect();
      current = null;
    };

    const onPointerOver = (event: PointerEvent): void => {
      const el = event.target instanceof Element ? event.target.closest<HTMLElement>(NAMED) : null;
      if (el === current) return;
      const chained = visible;
      leave();
      hide();
      if (!el) return;
      current = el;
      renamed.observe(el, { attributes: true, attributeFilter: [HOVER_NAME_ATTRIBUTE] });
      if (chained) show(el);
      else timer = window.setTimeout(() => show(el), REST_MS);
    };
    const onPointerLeave = (): void => {
      leave();
      hide();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') hide();
    };

    root.addEventListener('pointerover', onPointerOver);
    root.addEventListener('pointerleave', onPointerLeave);
    root.addEventListener('pointerdown', hide, true);
    root.addEventListener('scroll', hide, true);
    root.addEventListener('keydown', onKeyDown, true);
    return () => {
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointerleave', onPointerLeave);
      root.removeEventListener('pointerdown', hide, true);
      root.removeEventListener('scroll', hide, true);
      root.removeEventListener('keydown', onKeyDown, true);
      window.clearTimeout(timer);
      renamed.disconnect();
    };
  }, [rootRef]);

  if (!shown) return null;
  return (
    <Tooltip key={shown.id} open title={shown.name} placement="top">
      {/* Laid over the named control: the tooltip is hung from this, the control is left as it is. */}
      <span
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: shown.left,
          top: shown.top,
          width: shown.width,
          height: shown.height,
          pointerEvents: 'none',
        }}
      />
    </Tooltip>
  );
}
