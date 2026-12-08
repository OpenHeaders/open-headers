import { AppstoreOutlined, RightOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useCallback } from 'react';
import { usePopupKeyActions } from '../shortcuts/KeyboardNavContext';
import { usePopupShortcutLabel } from '../shortcuts/popup-shortcuts';
import { useOpenIntent } from './useOpenIntent';

/** The home's first action: the workspace, in its own tab — the open one when there is one. */
const OpenWorkspaceButton: React.FC = () => {
  const t = useT();
  const openIntent = useOpenIntent();
  const keyLabel = usePopupShortcutLabel('open-workspace');
  const open = useCallback(() => openIntent({ kind: 'open-workspace' }), [openIntent]);
  usePopupKeyActions({ onOpenWorkspace: open });

  return (
    <button type="button" className="oh-home-action oh-home-open-workspace" onClick={open}>
      <span className="oh-home-tile oh-home-action-mark">
        <AppstoreOutlined />
      </span>
      <span className="oh-home-action-words">
        <span className="oh-home-action-name">{t('popup.home.openWorkspace')}</span>
        <span className="oh-home-action-hint">{t('popup.home.openWorkspaceHint')}</span>
      </span>
      {keyLabel && <span className="oh-home-action-key">{keyLabel}</span>}
      <RightOutlined className="oh-home-chevron" />
    </button>
  );
};

export default OpenWorkspaceButton;
