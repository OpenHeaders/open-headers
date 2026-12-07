/**
 * SpecVisualList — a list of names on a spec's page: the messages an
 * operation or a reply lists, the servers a channel is on, the traits a
 * part takes. Every part the list can
 * name stands on one row with a tick, the ones the text lists marked;
 * a press on a tick asks for the part to be listed, or to be listed no
 * longer, and the spec's tab writes it. Nothing ticked is kept here:
 * the marks follow the text.
 *
 * A part's name stays the link that leads to it, and is no part of the
 * tick's press; the tick is named by the part. What the list holds that
 * is none of the parts it can name stands after them, ticked, as the
 * text writes its reference — in the warning colour where the format
 * rules it out. Its tick takes it out, and it leaves the row with it.
 *
 * A press leaves the focus on a part's tick, so the page's keys go on
 * from it: where the browser gives a pressed tick no focus of its own,
 * the tick takes it.
 */

import { Checkbox, type CheckboxChangeEvent, theme } from 'antd';
import type React from 'react';
import { PartLink } from '../../panels/spec-preview/SpecCardView';
import type { SpecValueList } from '../spec-value-lists';

const MONO = "'SF Mono', 'Fira Code', monospace";
const ROW_STYLE: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '2px 16px', padding: '3px 0' };
const ITEM_STYLE: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 };

function holdFocus(event: CheckboxChangeEvent): void {
  const tick = event.nativeEvent.target;
  if (tick instanceof HTMLElement && document.activeElement !== tick) tick.focus({ preventScroll: true });
}

interface SpecVisualListProps {
  list: SpecValueList;
  /** A name that is a part of the same text moves the focus there. */
  onReveal: (outlineKey: string) => void;
  /**
   * A reference for the list to hold from now on, or to hold no longer;
   * `leaves` where what was pressed leaves the page with it.
   */
  onListed: (written: string, listed: boolean, leaves: boolean) => void;
}

const SpecVisualList: React.FC<SpecVisualListProps> = ({ list, onReveal, onListed }) => {
  const { token } = theme.useToken();
  return (
    <div style={ROW_STYLE} data-testid="spec-visual-list">
      {list.parts.map((part) => (
        <span
          key={part.written}
          style={ITEM_STYLE}
          data-testid="spec-visual-list-part"
          data-value={part.written}
          data-listed={part.said}
        >
          <Checkbox
            checked={part.said}
            aria-label={part.name}
            onChange={(event) => {
              holdFocus(event);
              onListed(part.written, event.target.checked, false);
            }}
            data-testid="spec-visual-list-tick"
          />
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {part.outlineKey !== undefined ? (
              <PartLink outlineKey={part.outlineKey} onReveal={onReveal}>
                {part.name}
              </PartLink>
            ) : (
              part.name
            )}
          </span>
        </span>
      ))}
      {list.strays.map((stray, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a list may hold one reference twice, in the text's order
          key={index}
          style={ITEM_STYLE}
          data-testid="spec-visual-list-stray"
          data-value={stray.written}
          data-ruled-out={stray.ruledOut}
        >
          <Checkbox
            checked
            aria-label={stray.written}
            onChange={() => onListed(stray.written, false, true)}
            data-testid="spec-visual-list-tick"
          />
          <span
            style={{
              minWidth: 0,
              overflowWrap: 'anywhere',
              fontFamily: MONO,
              fontSize: 11,
              color: stray.ruledOut ? token.colorWarningText : token.colorTextSecondary,
            }}
          >
            {stray.written}
          </span>
        </span>
      ))}
    </div>
  );
};

export default SpecVisualList;
