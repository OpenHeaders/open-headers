import { PushpinOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import {
  AddressField,
  Back,
  BarButton,
  BrowserWindow,
  ExtensionRow,
  OwnButton,
  Press,
  PuzzlePiece,
  Reload,
  SidePanel,
  ThreeDots,
} from './parts';

/**
 * Edge's window with its Extensions menu open: the same two presses as
 * Chrome's, in Edge's own bar and menu. The bar ends in "…"; the row
 * ends in the side panel, the pin and "…"; the foot carries a puzzle
 * piece. The site switch and the row's two labels are left out.
 */
const EdgePin: React.FC<{ pinned: boolean }> = ({ pinned }) => {
  const t = useT();
  return (
    <BrowserWindow
      pinned={pinned}
      toolbar="edge"
      bar={
        <>
          <Back />
          <Reload />
          <AddressField />
          {pinned && <OwnButton />}
          <BarButton open>
            <PuzzlePiece />
            <Press n={1} />
          </BarButton>
          <BarButton>
            <ThreeDots />
          </BarButton>
        </>
      }
    >
      <div className="onb-brw-menu">
        <div className="onb-brw-menu-title">{t('onboarding.pin.menuTitle')}</div>
        <ExtensionRow>
          <span className="onb-brw-ctl">
            <SidePanel />
          </span>
          <span className="onb-brw-pin">
            <PushpinOutlined />
            <Press n={2} />
          </span>
          <span className="onb-brw-ctl">
            <ThreeDots />
          </span>
        </ExtensionRow>
        <div className="onb-brw-manage">
          <PuzzlePiece />
          {t('onboarding.pin.edge.menuManage')}
        </div>
      </div>
    </BrowserWindow>
  );
};

export default EdgePin;
