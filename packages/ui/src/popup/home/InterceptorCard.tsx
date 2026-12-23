import { BugOutlined } from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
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
import PillarCard, { type PillarLayout } from './PillarCard';
import RulesActiveSwitch from './RulesActiveSwitch';
import { type SiteWorkerSay, siteWorkerSay } from './site-worker-say';
import { useOpenIntent } from './useOpenIntent';
import type { TabRules } from './useTabRules';
import { useTabSiteWorker } from './useTabSiteWorker';

interface InterceptorCardProps {
  layout: PillarLayout;
  /** The tab the person is on, and the rules that apply there. */
  tab: TabRules;
}

/**
 * Browser Interceptor: what applies on this tab, whether rules run, and the
 * way to its panel inside the browser's DevTools. Where the site's service
 * worker did something to a rule of the tab, the count's line says so and
 * the one act that answers it stands beside "New rule". Where the host opens the
 * panel in a window of its own, "Inspect this tab" is one of the home's
 * main actions and the row's press shows how to reach the panel inside
 * DevTools; elsewhere the row carries the button, which shows those steps.
 */
const InterceptorCard: React.FC<InterceptorCardProps> = ({ layout, tab }) => {
  const t = useT();
  const openIntent = useOpenIntent();
  const { rules, pausedUids, isStatusLoaded } = useRules();
  const siteWorker = useTabSiteWorker();
  const { newRule } = usePopupOffers();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const inspectsInWindow = hasCapability('inspectorWindow');

  const open = useCallback(() => openIntent({ kind: 'open-tool-window', window: 'http-rules' }), [openIntent]);
  const togglePalette = useCallback(() => setPaletteOpen((shown) => !shown), []);
  const createRule = useCallback(
    (ruleType: ExtensionRuleType, templateKey?: string) => openIntent({ kind: 'create-rule', ruleType, templateKey }),
    [openIntent],
  );
  const showSteps = useCallback(() => setStepsOpen(true), []);
  usePopupKeyActions({ onOpenInterceptor: open, onAddRule: newRule ? togglePalette : undefined });

  let fact: string | null = null;
  let say: SiteWorkerSay | null = null;
  if (isStatusLoaded && tab.rules !== null) {
    if (rules.length === 0) fact = t('popup.home.noRules');
    else if (isRulePage(tab.url)) {
      fact = t('popup.home.rulesOnTab', { rules: rules.length, applying: countApplying(tab.rules, pausedUids) });
      say = siteWorkerSay(t, siteWorker);
    } else fact = t('shared.count.rules', { count: rules.length });
  }

  const worded = layout === 'card';
  return (
    <PillarCard
      pillar="interceptor"
      layout={layout}
      mark={<RequestRulesIcon />}
      name={t('workbench.toolWindows.httpRules')}
      fact={fact}
      note={say && <span className={say.heldBack ? 'oh-home-fact-held' : undefined}>{say.text}</span>}
      act={
        say && (
          <Button size="small" className="oh-home-act" onClick={say.onAct}>
            {say.act}
          </Button>
        )
      }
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
        fact={t(inspectsInWindow ? 'popup.home.devtoolsInBrowserFact' : 'popup.home.devtoolsFact')}
        onOpen={inspectsInWindow ? showSteps : undefined}
      >
        {!inspectsInWindow && (
          <Button size="small" className="oh-home-inspect" onClick={showSteps}>
            {t(worded ? 'popup.home.inspect' : 'popup.home.inspectShort')}
          </Button>
        )}
      </CompanionRow>
      {newRule && <AddRulePalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onSelect={createRule} />}
      <DebugNetworkPanel open={stepsOpen} onClose={() => setStepsOpen(false)} />
    </PillarCard>
  );
};

export default InterceptorCard;
