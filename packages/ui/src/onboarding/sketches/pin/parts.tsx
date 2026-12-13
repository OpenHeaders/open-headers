/**
 * What the drawings of a browser's window share: the window with its tab
 * and its page, the buttons of its bar, the extension's row in the
 * Extensions menu, and the number of a press.
 */

import { LeftOutlined, ReloadOutlined, RightOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import type React from 'react';
import type { OnboardingToolbar } from '../../toolbar';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');
const SAMPLE_SITE = 'app.openheaders.com';

/** A press, numbered as the list beside the drawing counts it. */
export const Press: React.FC<{ n: number }> = ({ n }) => <span className="onb-brw-n">{n}</span>;

export const PuzzlePiece: React.FC = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.4}
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 5.5h2.6a1.7 1.7 0 1 1 3.3 0h2.6v2.6a1.7 1.7 0 1 0 0 3.3V14H3z" />
  </svg>
);

export const ThreeDots: React.FC = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <circle cx="3" cy="8" r="1.4" />
    <circle cx="8" cy="8" r="1.4" />
    <circle cx="13" cy="8" r="1.4" />
  </svg>
);

export const MenuLines: React.FC = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" aria-hidden="true">
    <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
  </svg>
);

export const SidePanel: React.FC = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.3}
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="2" y="3.2" width="12" height="9.6" rx="2.2" />
    <path d="M6 3.2v9.6" />
  </svg>
);

/** A round button of the bar: dimmed where it has nowhere to go, open while its menu is. */
export const BarButton: React.FC<{ dim?: boolean; open?: boolean; children: React.ReactNode }> = ({
  dim,
  open,
  children,
}) => <span className={`onb-brw-ic${dim ? ' onb-dim' : ''}${open ? ' is-open' : ''}`}>{children}</span>;

export const Back: React.FC = () => (
  <BarButton>
    <LeftOutlined />
  </BarButton>
);

export const Forward: React.FC = () => (
  <BarButton dim>
    <RightOutlined />
  </BarButton>
);

export const Reload: React.FC = () => (
  <BarButton>
    <ReloadOutlined />
  </BarButton>
);

export const AddressField: React.FC = () => (
  <span className="onb-brw-omni">
    <i className="onb-brw-globe" />
    {SAMPLE_SITE}
  </span>
);

/** The extension's own button, where the toolbar holds it. */
export const OwnButton: React.FC = () => (
  <BarButton>
    <img src={logoUrl} alt="" />
  </BarButton>
);

/** The extension's row in the Extensions menu, ending in the controls that browser gives it. */
export const ExtensionRow: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="onb-brw-item">
    <img src={logoUrl} alt="" />
    <span className="onb-grow">Open Headers</span>
    {children}
  </div>
);

export interface BrowserWindowProps {
  pinned: boolean;
  /** The browser whose own rules the window takes; Chrome's window takes none. */
  toolbar?: Exclude<OnboardingToolbar, 'chrome'>;
  /** The bar's buttons, left to right. */
  bar: React.ReactNode;
  /** What stands open over the page. */
  children?: React.ReactNode;
}

export const BrowserWindow: React.FC<BrowserWindowProps> = ({ pinned, toolbar, bar, children }) => (
  <div className={`onb-sk onb-brw${toolbar ? ` is-${toolbar}` : ''}${pinned ? ' is-pinned' : ''}`} data-pinned={pinned}>
    <div className="onb-brw-tabs">
      <span className="onb-brw-dots">
        <i />
        <i />
        <i />
      </span>
      <span className="onb-brw-tab">
        <i className="onb-brw-globe" />
        {SAMPLE_SITE}
      </span>
    </div>
    <div className="onb-brw-bar">{bar}</div>
    <div className="onb-brw-page">
      <i style={{ width: '38%', height: 14 }} />
      <i style={{ width: '46%' }} />
      <i style={{ width: '40%' }} />
      <i style={{ width: '30%' }} />
      <i style={{ width: '43%', marginTop: 10 }} />
      <i style={{ width: '34%' }} />
    </div>
    {children}
  </div>
);
