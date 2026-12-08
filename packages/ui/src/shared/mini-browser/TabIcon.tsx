/**
 * TabIcon — a browser tab's site icon, at the size a tab's name is read at.
 * A tab with none, and one whose icon does not load, shows a globe.
 */

import { GlobalOutlined } from '@ant-design/icons';
import { useState } from 'react';
import './mini-browser.css';

export function TabIcon({ url }: { url: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (url === null || url === failed) return <GlobalOutlined className="oh-tab-icon" aria-hidden="true" />;
  return <img className="oh-tab-icon" src={url} alt="" onError={() => setFailed(url)} />;
}
