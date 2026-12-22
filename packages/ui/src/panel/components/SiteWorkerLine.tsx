/**
 * The line between the Network table's head and its rows that says what
 * the site's service worker did to a rule on this tab, with the one act
 * that answers it. Absent while there is nothing to say.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSiteWorker } from '../data/use-site-worker';

export function SiteWorkerLine() {
  const t = useT();
  const { state, setStopped } = useSiteWorker();
  if (state.handling === 'none') return null;

  const bypassed = state.handling === 'bypassed';
  return (
    <div className={`dt-site-worker-line dt-site-worker-line--${state.handling}`} role="status">
      <span className="dt-site-worker-line-mark" aria-hidden="true" />
      <span className="dt-site-worker-line-text">
        {bypassed
          ? t('panel.siteWorker.bypassed')
          : t('panel.siteWorker.held', {
              requests: t('panel.status.requests', { count: state.addresses.length }),
            })}
      </span>
      <button
        type="button"
        className={bypassed ? 'dt-btn' : 'dt-btn dt-btn-primary'}
        onClick={() => setStopped(bypassed)}
      >
        {bypassed ? t('panel.siteWorker.stopBypassing') : t('panel.siteWorker.bypass')}
      </button>
    </div>
  );
}
