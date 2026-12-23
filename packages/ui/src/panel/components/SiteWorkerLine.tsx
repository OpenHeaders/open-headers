/**
 * The line between the Network table's head and its rows that says what
 * the site's service worker did to a rule on this tab, with the one act
 * that answers it and, behind the (i) at its end, why. Absent while there
 * is nothing to say.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { useSetting } from '@openheaders/ui/workbench/settings/hooks';
import { useInspectedTabCdp } from '../data/use-inspected-tab-cdp';
import { useSiteWorker } from '../data/use-site-worker';
import { buildSiteWorkerInfo } from './site-worker-info';

export function SiteWorkerLine() {
  const t = useT();
  const { state, setStopped, reload, reloadPastWorker, clearCopies, setOff } = useSiteWorker();
  const { hasCdpCapability, cdpEnabled, paused, resume } = useInspectedTabCdp();
  const [, setCdpEnabled] = useSetting('inspection.cdpEnabled');
  if (state.handling === 'none') return null;

  const count = state.count ?? state.addresses.length;
  const answered = t('panel.siteWorker.held', { requests: t('panel.status.requests', { count }) });
  const said = {
    bypassed: {
      text: t('panel.siteWorker.bypassed'),
      act: t('panel.siteWorker.stopBypassing'),
      onAct: () => setStopped(true),
    },
    held: {
      text: answered,
      act: t('panel.siteWorker.bypass'),
      onAct: () => setStopped(false),
    },
    cleared: {
      text: t('panel.siteWorker.cleared', { count }),
      act: t('panel.siteWorker.reloadTab'),
      onAct: reload,
    },
    kept: {
      text: t('panel.siteWorker.kept', { count }),
      act: t('panel.siteWorker.clear'),
      onAct: clearCopies,
    },
    made: {
      text: answered,
      act: t('panel.siteWorker.reloadWithoutIt'),
      onAct: reloadPastWorker,
    },
  }[state.handling];

  return (
    <div className={`dt-site-worker-line dt-site-worker-line--${state.handling}`} role="status">
      <span className="dt-site-worker-line-mark" aria-hidden="true" />
      <span className="dt-site-worker-line-text">{said.text}</span>
      <button
        type="button"
        className={state.handling === 'bypassed' ? 'dt-btn' : 'dt-btn dt-btn-primary'}
        onClick={said.onAct}
      >
        {said.act}
      </button>
      <InfoTrigger
        content={buildSiteWorkerInfo(t, {
          handling: state.handling,
          addresses: state.addresses,
          count,
          off: state.off === true,
          onSetOff: hasCdpCapability ? setOff : undefined,
          onEnableDebug: hasCdpCapability && !cdpEnabled ? () => setCdpEnabled(true) : undefined,
          onResume: paused ? resume : undefined,
        })}
        className="oh-info-trigger--trailing"
        ariaLabel={t('panel.siteWorker.info.aria')}
        placement="bottomRight"
      />
    </div>
  );
}
