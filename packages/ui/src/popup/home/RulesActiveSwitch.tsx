import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSetting, useSettingsReady } from '@openheaders/ui/workbench/settings/hooks';
import { App, Switch, Tooltip } from 'antd';
import type React from 'react';
import { useCallback } from 'react';
import { usePopupKeyActions } from '../shortcuts/KeyboardNavContext';
import { usePopupShortcutLabel } from '../shortcuts/popup-shortcuts';

interface RulesActiveSwitchProps {
  /** The small switch with no words on it, for a row. */
  compact: boolean;
}

/** Whether rules run at all in this browser: pausing keeps every rule's own switch as it is. */
const RulesActiveSwitch: React.FC<RulesActiveSwitchProps> = ({ compact }) => {
  const t = useT();
  const { message } = App.useApp();
  const [paused, setPaused] = useSetting('rulesEngine.paused');
  const settingsReady = useSettingsReady();
  const keyLabel = usePopupShortcutLabel('toggle-rules-pause');

  const setActive = useCallback(
    (active: boolean) => {
      setPaused(!active);
      message.success(active ? t('popup.header.rulesResumed') : t('popup.header.rulesPaused'));
    },
    [setPaused, message, t],
  );
  const toggle = useCallback(() => setActive(paused), [setActive, paused]);
  usePopupKeyActions({ onToggleRulesPause: settingsReady ? toggle : undefined });

  const hint = paused ? t('popup.header.resumeRules') : t('popup.header.pauseRules');

  // Mounted only after settings hydrate, else the switch animates from the
  // default at every open; its room is kept so nothing beside it moves.
  return (
    <span className={`oh-home-switch${compact ? ' oh-home-switch-compact' : ''}`}>
      {settingsReady && (
        <Tooltip title={<ShortcutHintTitle label={keyLabel}>{hint}</ShortcutHintTitle>}>
          <Switch
            size={compact ? 'small' : 'medium'}
            checked={!paused}
            onChange={setActive}
            aria-label={hint}
            checkedChildren={compact ? undefined : t('popup.status.active')}
            unCheckedChildren={compact ? undefined : t('popup.status.paused')}
          />
        </Tooltip>
      )}
    </span>
  );
};

export default RulesActiveSwitch;
