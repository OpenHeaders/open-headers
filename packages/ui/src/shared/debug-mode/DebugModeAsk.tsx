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
 *
 * A press that goes on to something of its own hands it over as the
 * {@link DebugModeAskAct}: the card then says that act, runs it after the
 * word, and offers it without Debug mode as a third way out.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Checkbox, ConfigProvider, Popover, Typography } from 'antd';
import type { TooltipPlacement } from 'antd/es/tooltip';
import type React from 'react';
import { useState } from 'react';
import { DebuggingBarGlyph } from './DebuggingBarGlyph';
import type { DebugModeTurnOn } from './debug-mode-turn-on';

/** What the press goes on to do, where it does more than turn Debug mode on. */
export interface DebugModeAskAct {
  /** The act's name, the card's title. */
  title: string;
  /** The act drawn, with the browser's banner in it. */
  drawing: React.ReactNode;
  /** What Debug mode adds to the act, and what it brings. */
  body: string;
  /** The word: Debug mode on, then the act. */
  withDebugMode: string;
  /** The third way out: the act alone, Debug mode left off. */
  withoutDebugMode: string;
  run: () => void;
}

export interface DebugModeAskProps {
  ask: DebugModeTurnOn;
  act?: DebugModeAskAct;
  /** Where the card hangs from the control; footers open upward. */
  placement?: TooltipPlacement;
  /** The control that asks. */
  children: React.ReactElement;
}

export const DebugModeAsk: React.FC<DebugModeAskProps> = ({ ask, act, placement = 'top', children }) => (
  <Popover
    open={ask.asking}
    // The control's own press opens the card through the ask; the popover only hears the ways out.
    onOpenChange={(next) => {
      if (!next) ask.cancel();
    }}
    trigger="click"
    placement={placement}
    destroyOnHidden
    content={<DebugModeAskCard ask={ask} act={act} />}
  >
    {children}
  </Popover>
);

interface DebugModeAskCardProps {
  ask: DebugModeTurnOn;
  act?: DebugModeAskAct;
}

const DebugModeAskCard: React.FC<DebugModeAskCardProps> = ({ ask, act }) => {
  const t = useT();
  const [stopAsking, setStopAsking] = useState(false);
  const tick = (
    <Checkbox
      checked={stopAsking}
      onChange={(event) => setStopAsking(event.target.checked)}
      style={act ? { alignSelf: 'flex-start' } : { flex: 1, minWidth: 0 }}
    >
      {t('shared.chrome.debug.ask.dontShow')}
    </Checkbox>
  );
  const cancel = (
    <Button size="small" onClick={ask.cancel}>
      {t('shared.action.cancel')}
    </Button>
  );
  // The settings are written before the act runs: the act may close the surface the card is on.
  const turnOn = (
    <Button
      size="small"
      type="primary"
      autoFocus
      onClick={() => {
        ask.confirm(stopAsking);
        act?.run();
      }}
    >
      {act?.withDebugMode ?? t('shared.chrome.debug.ask.turnOn')}
    </Button>
  );
  return (
    // Scale antd controls down to the card's text size, as the Debug mode popover does.
    <ConfigProvider theme={{ token: { fontSize: 12 } }}>
      <div
        data-testid="debug-mode-ask"
        style={{ width: 'min(336px, calc(100vw - 48px))', display: 'flex', flexDirection: 'column', gap: 8 }}
      >
        <Typography.Text strong style={{ fontSize: 14 }}>
          {act?.title ?? t('shared.chrome.debug.ask.title')}
        </Typography.Text>
        {act?.drawing ?? <DebuggingBarGlyph />}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {act?.body ?? t('shared.chrome.debug.ask.body')}
        </Typography.Text>
        {act ? (
          // Three ways out need the line to themselves: the tick stands above them.
          <>
            {tick}
            <div
              style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}
            >
              <Button
                size="small"
                type="link"
                style={{ marginInlineEnd: 'auto', paddingInline: 0 }}
                onClick={() => {
                  ask.cancel();
                  act.run();
                }}
              >
                {act.withoutDebugMode}
              </Button>
              {/* Where the line breaks, Cancel and the word stay side by side. */}
              <span style={{ display: 'inline-flex', gap: 8 }}>
                {cancel}
                {turnOn}
              </span>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {tick}
            {cancel}
            {turnOn}
          </div>
        )}
      </div>
    </ConfigProvider>
  );
};
