import { hostNavigation } from '@openheaders/core/navigation';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { DebuggingBarGlyph, DebugModeAsk, useDebugModeTurnOn } from '@openheaders/ui/shared/debug-mode';
import { Button, Tooltip } from 'antd';
import type { TooltipPlacement } from 'antd/es/tooltip';
import type React from 'react';
import { useCallback } from 'react';

interface InspectButtonProps {
  label: string;
  /** The tab is known, and is not a page the window can be held on. */
  unavailable: boolean;
  /** The host's way to open the panel in a window of its own. */
  openWindow: (tabId: number) => Promise<{ ok: boolean }>;
  /** Where the card hangs from the button. */
  placement: TooltipPlacement;
}

/**
 * "Inspect this tab" where the host opens the panel in a window of its own.
 *
 * The window shows response bodies and the Console only with Debug mode
 * on, and a request listed before it is on never gets its body — so with
 * Debug mode off the press asks first, and offers the window either way.
 * Where the question is stopped the press opens the window and leaves
 * Debug mode as it stands: Inspect never turns it on unasked.
 */
const InspectButton: React.FC<InspectButtonProps> = ({ label, unavailable, openWindow, placement }) => {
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
    <Tooltip title={unavailable ? t('popup.home.inspectUnavailable') : undefined}>
      <span className="oh-home-inspect-hold">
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
          <Button
            size="small"
            className="oh-home-inspect"
            disabled={unavailable}
            onClick={turnOn.asking || turnOn.asks ? turnOn.request : inspect}
          >
            {label}
          </Button>
        </DebugModeAsk>
      </span>
    </Tooltip>
  );
};

export default InspectButton;
