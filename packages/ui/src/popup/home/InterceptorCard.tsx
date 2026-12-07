import { BugOutlined } from '@ant-design/icons';
import { getCapability } from '@openheaders/core/capabilities';
import type { ExtensionRuleType } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { RequestRulesIcon } from '@openheaders/ui/shared/icons';
import { Button } from 'antd';
import type React from 'react';
import { useCallback, useState } from 'react';
import { AddRulePalette } from '../components/AddRulePalette';
import DebugNetworkPanel from '../components/DebugNetworkPanel';
import { usePopupOffers } from '../offers/PopupOffersContext';
import { usePopupKeyActions } from '../shortcuts/KeyboardNavContext';
import CompanionRow from './CompanionRow';
import CreateButton from './CreateButton';
import { countApplying, isRulePage } from './home-counts';
import InspectButton from './InspectButton';
import PillarCard, { type PillarLayout } from './PillarCard';
import RulesActiveSwitch from './RulesActiveSwitch';
import { useOpenIntent } from './useOpenIntent';
import { useTabRules } from './useTabRules';

/**
 * Browser Interceptor: what applies on this tab, whether rules run, and the
 * way to its panel. Where the host can open the panel in a window of its
 * own, "Inspect this tab" does that ({@link InspectButton}) and the row's
 * own press shows how to reach the panel inside DevTools; elsewhere the
 * button shows those steps.
 */
const InterceptorCard: React.FC<{ layout: PillarLayout }> = ({ layout }) => {
  const t = useT();
  const openIntent = useOpenIntent();
  const { rules, pausedUids, isStatusLoaded } = useRules();
  const tab = useTabRules();
  const { newRule } = usePopupOffers();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const openWindow = getCapability('inspectorWindow');

  const open = useCallback(() => openIntent({ kind: 'open-tool-window', window: 'http-rules' }), [openIntent]);
  const togglePalette = useCallback(() => setPaletteOpen((shown) => !shown), []);
  const createRule = useCallback(
    (ruleType: ExtensionRuleType, templateKey?: string) => openIntent({ kind: 'create-rule', ruleType, templateKey }),
    [openIntent],
  );
  const showSteps = useCallback(() => setStepsOpen(true), []);
  usePopupKeyActions({ onOpenInterceptor: open, onAddRule: newRule ? togglePalette : undefined });

  let fact: string | null = null;
  if (isStatusLoaded && tab.rules !== null) {
    if (rules.length === 0) fact = t('popup.home.noRules');
    else if (isRulePage(tab.url))
      fact = t('popup.home.rulesOnTab', { rules: rules.length, applying: countApplying(tab.rules, pausedUids) });
    else fact = t('shared.count.rules', { count: rules.length });
  }

  const worded = layout === 'card';
  const inspectLabel = t(worded ? 'popup.home.inspect' : 'popup.home.inspectShort');
  // Until the tab is known the button stands as it always did.
  const cannotInspect = tab.rules !== null && !isRulePage(tab.url);
  return (
    <PillarCard
      pillar="interceptor"
      layout={layout}
      mark={<RequestRulesIcon />}
      name={t('workbench.toolWindows.httpRules')}
      fact={fact}
      onOpen={open}
      state={<RulesActiveSwitch compact={!worded} />}
      create={
        newRule && (
          <CreateButton
            label={t('workbench.sidebar.header.newRule')}
            worded={worded}
            onClick={() => setPaletteOpen(true)}
          />
        )
      }
    >
      <CompanionRow
        companion="devtools"
        mark={<BugOutlined />}
        name={t('shared.awareness.kind.devpanel')}
        fact={t('popup.home.devtoolsFact')}
        onOpen={openWindow ? showSteps : undefined}
      >
        {openWindow ? (
          <InspectButton
            label={inspectLabel}
            unavailable={cannotInspect}
            openWindow={openWindow}
            placement={worded ? 'right' : 'bottom'}
          />
        ) : (
          <Button size="small" className="oh-home-inspect" onClick={showSteps}>
            {inspectLabel}
          </Button>
        )}
      </CompanionRow>
      {newRule && <AddRulePalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onSelect={createRule} />}
      <DebugNetworkPanel open={stepsOpen} onClose={() => setStepsOpen(false)} />
    </PillarCard>
  );
};

export default InterceptorCard;
