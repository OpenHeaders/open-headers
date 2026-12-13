import { PushpinOutlined, SettingOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import {
  AddressField,
  Back,
  BarButton,
  BrowserWindow,
  ExtensionRow,
  Forward,
  OwnButton,
  Press,
  PuzzlePiece,
  Reload,
} from './parts';

/**
 * Chrome's window with its Extensions menu open: the two presses that
 * pin the button. Pinned, the button stands in the toolbar and the
 * numbers go.
 */
const ChromePin: React.FC<{ pinned: boolean }> = ({ pinned }) => {
  const t = useT();
  return (
    <BrowserWindow
      pinned={pinned}
      bar={
        <>
          <Back />
          <Forward />
          <Reload />
          <AddressField />
          {pinned && <OwnButton />}
          <BarButton open>
            <PuzzlePiece />
            <Press n={1} />
          </BarButton>
        </>
      }
    >
      <div className="onb-brw-menu">
        <div className="onb-brw-menu-title">{t('onboarding.pin.menuTitle')}</div>
        <ExtensionRow>
          <span className="onb-brw-pin">
            <PushpinOutlined />
            <Press n={2} />
          </span>
        </ExtensionRow>
        <div className="onb-brw-manage">
          <SettingOutlined />
          {t('onboarding.pin.menuManage')}
        </div>
      </div>
    </BrowserWindow>
  );
};

export default ChromePin;
