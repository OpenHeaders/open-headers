import type React from 'react';
import type { OnboardingToolbar } from '../toolbar';
import ChromePin from './pin/ChromePin';
import EdgePin from './pin/EdgePin';
import FirefoxPin from './pin/FirefoxPin';

const DRAWINGS: Record<OnboardingToolbar, React.FC<{ pinned: boolean }>> = {
  chrome: ChromePin,
  edge: EdgePin,
  firefox: FirefoxPin,
};

/**
 * A browser window with its Extensions menu open, drawn as that browser
 * shows it: the presses that pin the button, numbered as the list beside
 * the drawing.
 */
const BrowserPinSketch: React.FC<{ pinned: boolean; toolbar: OnboardingToolbar }> = ({ pinned, toolbar }) => {
  const Drawing = DRAWINGS[toolbar];
  return <Drawing pinned={pinned} />;
};

export default BrowserPinSketch;
