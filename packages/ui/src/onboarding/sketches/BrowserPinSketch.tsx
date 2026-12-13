import { LeftOutlined, PushpinOutlined, ReloadOutlined, RightOutlined, SettingOutlined } from '@ant-design/icons';
import { hostAssets } from '@openheaders/core/assets';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');
const SAMPLE_SITE = 'app.openheaders.com';

const PuzzlePiece: React.FC = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" aria-hidden="true">
    <path d="M3 5.5h2.6a1.7 1.7 0 1 1 3.3 0h2.6v2.6a1.7 1.7 0 1 0 0 3.3V14H3z" />
  </svg>
);

/**
 * A browser window with its Extensions menu open: the two presses that
 * pin the button, numbered as the list beside the drawing. Pinned, the
 * button stands in the toolbar and the numbers go.
 */
const BrowserPinSketch: React.FC<{ pinned: boolean }> = ({ pinned }) => {
  const t = useT();
  return (
    <div className={`onb-sk onb-brw${pinned ? ' is-pinned' : ''}`} data-pinned={pinned}>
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
      <div className="onb-brw-bar">
        <span className="onb-brw-ic">
          <LeftOutlined />
        </span>
        <span className="onb-brw-ic onb-dim">
          <RightOutlined />
        </span>
        <span className="onb-brw-ic">
          <ReloadOutlined />
        </span>
        <span className="onb-brw-omni">
          <i className="onb-brw-globe" />
          {SAMPLE_SITE}
        </span>
        {pinned && (
          <span className="onb-brw-ic">
            <img src={logoUrl} alt="" />
          </span>
        )}
        <span className="onb-brw-ic is-open">
          <PuzzlePiece />
          <span className="onb-brw-n">1</span>
        </span>
      </div>
      <div className="onb-brw-page">
        <i style={{ width: '38%', height: 14 }} />
        <i style={{ width: '46%' }} />
        <i style={{ width: '40%' }} />
        <i style={{ width: '30%' }} />
        <i style={{ width: '43%', marginTop: 10 }} />
        <i style={{ width: '34%' }} />
      </div>
      <div className="onb-brw-menu">
        <div className="onb-brw-menu-title">{t('onboarding.pin.menuTitle')}</div>
        <div className="onb-brw-item">
          <img src={logoUrl} alt="" />
          <span className="onb-grow">Open Headers</span>
          <span className="onb-brw-pin">
            <PushpinOutlined />
            <span className="onb-brw-n">2</span>
          </span>
        </div>
        <div className="onb-brw-manage">
          <SettingOutlined />
          {t('onboarding.pin.menuManage')}
        </div>
      </div>
    </div>
  );
};

export default BrowserPinSketch;
