import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import {
  AddressField,
  Back,
  BarButton,
  BrowserWindow,
  ExtensionRow,
  Forward,
  MenuLines,
  OwnButton,
  Press,
  PuzzlePiece,
  Reload,
  ThreeDots,
} from './parts';

/**
 * Firefox's window with its Extensions panel open: three presses pin
 * the button — the puzzle piece, the three dots beside the name, then
 * "Pin to Toolbar" in the menu they open. Pinned, the button stands
 * right of the puzzle piece and has left the panel, so no panel is
 * drawn.
 */
const FirefoxPin: React.FC<{ pinned: boolean }> = ({ pinned }) => {
  const t = useT();
  return (
    <BrowserWindow
      pinned={pinned}
      toolbar="firefox"
      bar={
        <>
          <Back />
          <Forward />
          <Reload />
          <AddressField />
          <BarButton open={!pinned}>
            <PuzzlePiece />
            {!pinned && <Press n={1} />}
          </BarButton>
          {pinned && <OwnButton />}
          <BarButton>
            <MenuLines />
          </BarButton>
        </>
      }
    >
      {!pinned && (
        <>
          <div className="onb-brw-menu">
            <div className="onb-brw-menu-title">{t('onboarding.pin.menuTitle')}</div>
            <ExtensionRow>
              <span className="onb-brw-ctl is-target">
                <ThreeDots />
                <Press n={2} />
              </span>
            </ExtensionRow>
            <div className="onb-brw-manage">{t('onboarding.pin.menuManage')}</div>
          </div>
          <div className="onb-brw-sub">
            <div className="is-target">
              <i />
              {t('onboarding.pin.firefox.menuPin')}
              <Press n={3} />
            </div>
            <div>{t('onboarding.pin.firefox.menuManageOne')}</div>
          </div>
        </>
      )}
    </BrowserWindow>
  );
};

export default FirefoxPin;
