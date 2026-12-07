/**
 * DebugModeAsk — the question a press asks before it turns Debug mode on:
 * a card hung from the control that was pressed, never a dialog over the
 * surface. It shows the browser's debugging banner as the browser will
 * draw it, says in one sentence where it shows, and waits for the word.
 *
 * The confirming button says the act's own name; Cancel, a click outside
 * or Escape leaves everything as it was. The tick stops the question for
 * good — it counts only with the word, and Settings → Debug mode brings
 * the question back.
 *
 * Wrap the control whose press turns Debug mode on and hand that press to
 * {@link DebugModeTurnOn.request}; the card opens and closes by the ask
 * alone.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Checkbox, ConfigProvider, Popover, Typography } from 'antd';
import type { TooltipPlacement } from 'antd/es/tooltip';
import type React from 'react';
import { useState } from 'react';
import { DebuggingBarGlyph } from './DebuggingBarGlyph';
import type { DebugModeTurnOn } from './debug-mode-turn-on';

export interface DebugModeAskProps {
  ask: DebugModeTurnOn;
  /** Where the card hangs from the control; footers open upward. */
  placement?: TooltipPlacement;
  /** The control that asks. */
  children: React.ReactElement;
}

export const DebugModeAsk: React.FC<DebugModeAskProps> = ({ ask, placement = 'top', children }) => (
  <Popover
    open={ask.asking}
    // The control's own press opens the card through the ask; the popover only hears the ways out.
    onOpenChange={(next) => {
      if (!next) ask.cancel();
    }}
    trigger="click"
    placement={placement}
    destroyOnHidden
    content={<DebugModeAskCard onTurnOn={ask.confirm} onCancel={ask.cancel} />}
  >
    {children}
  </Popover>
);

interface DebugModeAskCardProps {
  onTurnOn: (stopAsking: boolean) => void;
  onCancel: () => void;
}

const DebugModeAskCard: React.FC<DebugModeAskCardProps> = ({ onTurnOn, onCancel }) => {
  const t = useT();
  const [stopAsking, setStopAsking] = useState(false);
  return (
    // Scale antd controls down to the card's text size, as the Debug mode popover does.
    <ConfigProvider theme={{ token: { fontSize: 12 } }}>
      <div
        data-testid="debug-mode-ask"
        style={{ width: 'min(336px, calc(100vw - 48px))', display: 'flex', flexDirection: 'column', gap: 8 }}
      >
        <Typography.Text strong style={{ fontSize: 14 }}>
          {t('shared.chrome.debug.ask.title')}
        </Typography.Text>
        <DebuggingBarGlyph />
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t('shared.chrome.debug.ask.body')}
        </Typography.Text>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Checkbox
            checked={stopAsking}
            onChange={(event) => setStopAsking(event.target.checked)}
            style={{ flex: 1, minWidth: 0 }}
          >
            {t('shared.chrome.debug.ask.dontShow')}
          </Checkbox>
          <Button size="small" onClick={onCancel}>
            {t('shared.action.cancel')}
          </Button>
          <Button size="small" type="primary" autoFocus onClick={() => onTurnOn(stopAsking)}>
            {t('shared.chrome.debug.ask.turnOn')}
          </Button>
        </div>
      </div>
    </ConfigProvider>
  );
};
