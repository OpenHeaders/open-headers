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

const BANNER_NAME = '“Open Headers”';
const BANNER_WORDS = 'started debugging this browser';
const BANNER_CANCEL = 'Cancel';
const PAGE_LINE_WIDTHS = ['58%', '80%', '44%'] as const;
const INSPECTOR_ROWS = ['GET  /api/user  200', 'POST /api/cart  200', 'GET  /logo.svg  200'] as const;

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
        <b style={{ color: token.colorPrimary }}>{BANNER_NAME}</b> {BANNER_WORDS}
      </span>
      <span
        style={{ flex: 'none', padding: '0 6px', border: `1px solid ${token.colorBorder}`, borderRadius: 8, fontSize: 8.5 }}
      >
        {BANNER_CANCEL}
      </span>
      <span style={{ flex: 'none', color: token.colorTextTertiary }}>✕</span>
    </div>
  );
};

/** A small window in the line style of the popup's "open DevTools" drawings. */
const WindowFrame: React.FC<{ title: string; style?: React.CSSProperties; children: React.ReactNode }> = ({
  title,
  style,
  children,
}) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        border: `1px solid ${token.colorBorder}`,
        borderRadius: 6,
        overflow: 'hidden',
        background: token.colorBgContainer,
        textAlign: 'left',
        ...style,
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
        {title}
      </div>
      {children}
    </div>
  );
};

/**
 * The banner where the browser draws it: a small browser window, the
 * banner lit under its title. With `inspector`, the window "Inspect this
 * tab" opens stands over the page's corner, its requests listed.
 */
export const DebuggingBarGlyph: React.FC<{ inspector?: boolean }> = ({ inspector }) => {
  const { token } = theme.useToken();
  return (
    <div
      aria-hidden
      data-testid="debugging-bar-glyph"
      style={inspector ? { position: 'relative', margin: '0 6px 8px 0' } : undefined}
    >
      <WindowFrame title="example.com">
        <DebuggingBar style={{ margin: 3 }} />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
            // The page keeps room under its lines for the window that stands over it.
            padding: inspector ? '7px 9px 30px' : '7px 9px 9px',
          }}
        >
          {PAGE_LINE_WIDTHS.map((width) => (
            <i
              key={width}
              style={{ display: 'block', height: 4, width, borderRadius: 2, background: token.colorFillSecondary }}
            />
          ))}
        </div>
      </WindowFrame>
      {inspector && (
        <WindowFrame
          title="Open Headers"
          style={{ position: 'absolute', right: -6, bottom: -8, width: 128, boxShadow: token.boxShadowTertiary }}
        >
          {INSPECTOR_ROWS.map((row, index) => (
            <div
              key={row}
              data-testid="debugging-bar-glyph-row"
              style={{
                padding: '1px 6px',
                whiteSpace: 'pre',
                fontFamily: token.fontFamilyCode,
                fontSize: 8,
                lineHeight: 1.55,
                color: index === 1 ? token.colorPrimary : token.colorTextSecondary,
                background: index === 1 ? token.colorPrimaryBg : undefined,
              }}
            >
              {row}
            </div>
          ))}
        </WindowFrame>
      )}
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
