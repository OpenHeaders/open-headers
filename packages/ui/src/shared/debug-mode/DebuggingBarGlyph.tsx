/**
 * The browser's own debugging banner, drawn — what a tab under Debug mode
 * brings to every tab of the browser.
 *
 * The banner's words are the browser's, so they stay as the browser
 * writes them, like the name it shows there.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';

const PAGE_LINE_WIDTHS = ['58%', '80%', '44%'] as const;

/** The banner alone, lit. */
const DebuggingBar: React.FC<{ style?: React.CSSProperties }> = ({ style }) => {
  const { token } = theme.useToken();
  return (
    <div
      aria-hidden
      data-testid="debugging-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 6px',
        borderRadius: 4,
        background: token.colorPrimaryBg,
        boxShadow: `0 0 0 1.5px ${token.colorPrimary}`,
        fontSize: 9.5,
        lineHeight: 1.3,
        color: token.colorText,
        textAlign: 'left',
        ...style,
      }}
    >
      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        <b style={{ color: token.colorPrimary }}>“Open Headers”</b> started debugging this browser
      </span>
      <span
        style={{ flex: 'none', padding: '0 6px', border: `1px solid ${token.colorBorder}`, borderRadius: 8, fontSize: 8.5 }}
      >
        Cancel
      </span>
      <span style={{ flex: 'none', color: token.colorTextTertiary }}>✕</span>
    </div>
  );
};

/**
 * The banner where the browser draws it: a small browser window in the
 * line style of the popup's "open DevTools" drawings, the banner lit
 * under its title.
 */
export const DebuggingBarGlyph: React.FC = () => {
  const { token } = theme.useToken();
  return (
    <div
      aria-hidden
      data-testid="debugging-bar-glyph"
      style={{
        border: `1px solid ${token.colorBorder}`,
        borderRadius: 6,
        overflow: 'hidden',
        background: token.colorBgContainer,
        textAlign: 'left',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '3px 7px',
          background: token.colorFillSecondary,
          borderBottom: `1px solid ${token.colorBorder}`,
          fontSize: 9,
          fontWeight: 700,
          lineHeight: 1.4,
          color: token.colorText,
        }}
      >
        <span style={{ display: 'inline-flex', gap: 3 }}>
          {[0, 1, 2].map((dot) => (
            <i key={dot} style={{ width: 5, height: 5, borderRadius: '50%', background: token.colorTextTertiary }} />
          ))}
        </span>
        example.com
      </div>
      <DebuggingBar style={{ margin: 3 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, padding: '7px 9px 9px' }}>
        {PAGE_LINE_WIDTHS.map((width) => (
          <i
            key={width}
            style={{ display: 'block', height: 4, width, borderRadius: 2, background: token.colorFillSecondary }}
          />
        ))}
      </div>
    </div>
  );
};

/**
 * The banner with its one sentence — for a card that offers Debug mode
 * among other things and says, in place, what turning it on brings. The
 * banner alone, with no window around it: the card's own matter keeps
 * its room.
 */
export const DebuggingBarNote: React.FC = () => {
  const t = useT();
  return (
    <div data-testid="debugging-bar-note" style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
      <DebuggingBar style={{ margin: 2 }} />
      <span>{t('shared.chrome.debug.ask.body')}</span>
    </div>
  );
};
