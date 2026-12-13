import { hostAssets } from '@openheaders/core/assets';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { Press } from './pin/parts';

const logoUrl = hostAssets.resolveUrl('images/logo-pixel.svg');

/** The mark of the notice Safari shows once every website is allowed. */
const RaisedHand: React.FC = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <rect x="3" y="4.2" width="1.8" height="6" rx=".9" />
    <rect x="5.4" y="2.4" width="1.8" height="7" rx=".9" />
    <rect x="7.8" y="2" width="1.8" height="7.4" rx=".9" />
    <rect x="10.2" y="3" width="1.8" height="6.6" rx=".9" />
    <path d="M3 8.6h9v2.1A4.3 4.3 0 0 1 7.7 15h-.4A4.3 4.3 0 0 1 3 10.7z" />
  </svg>
);

const Bar: React.FC<{ width: string }> = ({ width }) => <i className="onb-set-bar" style={{ width }} />;

/**
 * Safari's Settings on its Extensions pane, the extension picked in the
 * list: the two presses that allow it on every website. Allowed, the pane
 * shows Safari's notice in the button's place and the numbers go.
 *
 * The two buttons stand side by side in Safari and are drawn one under
 * the other, so they fit in every language. Left out: the Settings' row of
 * icons, the list's ticks, the other extensions' names and the pane's
 * other sections.
 */
const SiteAccessSketch: React.FC<{ allowed: boolean }> = ({ allowed }) => {
  const t = useT();
  return (
    <div className="onb-sk onb-set" data-allowed={allowed}>
      <div className="onb-set-top">
        <span className="onb-brw-dots">
          <i />
          <i />
          <i />
        </span>
        <b>{t('onboarding.allow.windowTitle')}</b>
      </div>
      <div className="onb-set-body">
        <div className="onb-set-list">
          <div className="onb-set-row is-sel">
            <img src={logoUrl} alt="" />
            <span className="onb-set-name">Open Headers</span>
            {!allowed && <Press n={1} />}
          </div>
          <div className="onb-set-row">
            <i className="onb-set-ico" />
            <Bar width="56px" />
          </div>
          <div className="onb-set-row">
            <i className="onb-set-ico" />
            <Bar width="40px" />
          </div>
        </div>
        <div className="onb-set-pane">
          <div className="onb-set-head">
            <img src={logoUrl} alt="" />
            <div>
              <b>Open Headers</b>
              <Bar width="88%" />
              <Bar width="52%" />
            </div>
          </div>
          {allowed ? (
            <div className="onb-set-note">
              <RaisedHand />
              <div>
                <Bar width="92%" />
                <Bar width="70%" />
              </div>
            </div>
          ) : (
            <div className="onb-set-what">
              <Bar width="58%" />
              <Bar width="82%" />
            </div>
          )}
          <div className="onb-set-btns">
            <span className="onb-set-btn">{t('onboarding.allow.editWebsites')}</span>
            {!allowed && (
              <span className="onb-set-btn is-target">
                {t('onboarding.allow.alwaysAllow')}
                <Press n={2} />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SiteAccessSketch;
