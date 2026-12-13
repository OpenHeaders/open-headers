import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { type NetworkLine, NetworkRow } from './parts';
import { SAMPLE_HOST } from './RuleSketch';

/** The Network list, to a few of a page's requests; `site` names the page over them. */
const NetworkSketch: React.FC<{ lines: readonly NetworkLine[]; site?: boolean; flat?: boolean }> = ({
  lines,
  site,
  flat,
}) => {
  const t = useT();
  return (
    <div className={`onb-sk${flat ? ' is-flat' : ''}`} data-sketch="network">
      {site && (
        <div className="onb-head">
          {t('panel.toolWindows.network')}
          <span className="onb-dim">{SAMPLE_HOST}</span>
        </div>
      )}
      <div className="onb-net-pad" />
      {lines.map((line) => (
        <NetworkRow key={line.name} line={line} />
      ))}
      <div className="onb-net-pad" />
    </div>
  );
};

export default NetworkSketch;
