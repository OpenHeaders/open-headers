import { useSurface } from '@openheaders/ui/shared/surface';
import type React from 'react';
import ApiRequestsCard from './ApiRequestsCard';
import InterceptorCard from './InterceptorCard';
import OpenWorkspaceButton from './OpenWorkspaceButton';

/**
 * The popup's and the side panel's home: the way to the workspace, and
 * to its two pillars. Every control is a launch point — nothing is
 * edited here.
 */
const Home: React.FC = () => {
  const surface = useSurface();
  const layout = surface.mode === 'sidepanel' ? 'row' : 'card';
  return (
    <div className="oh-home" data-layout={layout}>
      <OpenWorkspaceButton />
      <div className="oh-home-cards">
        <InterceptorCard layout={layout} />
        <ApiRequestsCard layout={layout} />
      </div>
    </div>
  );
};

export default Home;
