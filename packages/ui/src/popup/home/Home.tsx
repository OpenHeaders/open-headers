import { getCapability } from '@openheaders/core/capabilities';
import { useSurface } from '@openheaders/ui/shared/surface';
import type React from 'react';
import ApiRequestsCard from './ApiRequestsCard';
import { isRulePage } from './home-counts';
import InspectButton from './InspectButton';
import InterceptorCard from './InterceptorCard';
import OpenWorkspaceButton from './OpenWorkspaceButton';
import { useTabRules } from './useTabRules';

/**
 * The popup's and the side panel's home: its main actions — the workspace
 * and, where the host opens the panel in a window of its own, this tab in
 * that window — then the workspace's two pillars. Every control is a launch
 * point — nothing is edited here.
 */
const Home: React.FC = () => {
  const surface = useSurface();
  const layout = surface.mode === 'sidepanel' ? 'row' : 'card';
  const tab = useTabRules();
  const openWindow = getCapability('inspectorWindow');
  // Until the tab is known Inspect stands as it does on a page it can open.
  const cannotInspect = tab.rules !== null && !isRulePage(tab.url);
  return (
    <div className="oh-home" data-layout={layout}>
      <div className="oh-home-actions">
        <OpenWorkspaceButton />
        {openWindow && (
          <InspectButton
            unavailable={cannotInspect}
            openWindow={openWindow}
            placement={layout === 'card' ? 'left' : 'bottom'}
          />
        )}
      </div>
      <div className="oh-home-cards">
        <InterceptorCard layout={layout} tab={tab} />
        <ApiRequestsCard layout={layout} />
      </div>
    </div>
  );
};

export default Home;
