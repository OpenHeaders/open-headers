import { BugOutlined, RightOutlined } from '@ant-design/icons';
import { hostNavigation } from '@openheaders/core/navigation';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { DebuggingBarGlyph, DebugModeAsk, useDebugModeTurnOn } from '@openheaders/ui/shared/debug-mode';
import type { TooltipPlacement } from 'antd/es/tooltip';
import type React from 'react';
import { useCallback } from 'react';

interface InspectButtonProps {
  /** The tab is known, and is not a page the window can be held on. */
  unavailable: boolean;
  /** The host's way to open the panel in a window of its own. */
  openWindow: (tabId: number) => Promise<{ ok: boolean }>;
  /** Where the card hangs from the action. */
  placement: TooltipPlacement;
}

/**
 * "Inspect this tab", the home's second action, where the host opens the
 * panel in a window of its own. On a page the window cannot be held on it
 * is disabled, and its line says so.
 *
 * The window shows response bodies and the Console only with Debug mode
 * on, and a request listed before it is on never gets its body — so with
 * Debug mode off the press asks first, and offers the window either way.
 * Where the question is stopped the press opens the window and leaves
 * Debug mode as it stands: Inspect never turns it on unasked.
 */
const InspectButton: React.FC<InspectButtonProps> = ({ unavailable, openWindow, placement }) => {
  const t = useT();
  const turnOn = useDebugModeTurnOn();
  // The tab is read at the press: the window opens on the tab the person is on then.
  const inspect = useCallback(() => {
    void hostNavigation
      .getActiveTab()
      .then((active) => (active ? openWindow(active.id) : undefined))
      .catch(() => {});
  }, [openWindow]);

  return (
    <DebugModeAsk
      ask={turnOn}
      placement={placement}
      act={{
        title: t('popup.home.inspect'),
        drawing: <DebuggingBarGlyph inspector />,
        body: t('popup.home.inspectAsk.body'),
        withDebugMode: t('popup.home.inspectAsk.turnOn'),
        withoutDebugMode: t('popup.home.inspectAsk.without'),
        run: inspect,
      }}
    >
      <button
        type="button"
        className="oh-home-action oh-home-inspect"
        disabled={unavailable}
        onClick={turnOn.asking || turnOn.asks ? turnOn.request : inspect}
      >
        <span className="oh-home-tile oh-home-action-mark">
          <BugOutlined />
        </span>
        <span className="oh-home-action-words">
          <span className="oh-home-action-name">{t('popup.home.inspect')}</span>
          <span className="oh-home-action-hint">
            {t(unavailable ? 'popup.home.inspectUnavailable' : 'popup.home.devtoolsFact')}
          </span>
        </span>
        <RightOutlined className="oh-home-chevron" />
      </button>
    </DebugModeAsk>
  );
};

export default InspectButton;
