/**
 * "What are you connecting?" as tiles, one picked at a time: each a
 * kind's mark, its name and one line of what it covers. A form field —
 * it takes and gives its value as any input does.
 */

import { CheckOutlined } from '@ant-design/icons';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type DeviceFlow, type DeviceKind, KIND_NAMES, KINDS_OFFERED } from './device-kind';
import KindMark from './KindMark';

const DeviceKindTiles: React.FC<{
  flow: DeviceFlow;
  value?: DeviceKind;
  onChange?: (kind: DeviceKind) => void;
  label: string;
  testId: string;
}> = ({ flow, value, onChange, label, testId }) => {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 10 }} data-testid={testId}>
      {KINDS_OFFERED[flow].map((offer) => (
        // biome-ignore lint/a11y/useSemanticElements: a tile holds a mark and two lines, which a radio input cannot
        <button
          key={offer.kind}
          type="button"
          role="radio"
          aria-checked={value === offer.kind}
          className="oh-device-kind-tile"
          onClick={() => onChange?.(offer.kind)}
          data-testid={`${testId}-${offer.kind}`}
        >
          <KindMark kind={offer.kind} />
          <span style={{ minWidth: 0 }}>
            <span className="oh-device-kind-tile-name">{t(KIND_NAMES[offer.kind])}</span>
            <span className="oh-device-kind-tile-says">{t(offer.says)}</span>
          </span>
          <span className="oh-device-kind-tile-check" aria-hidden>
            <CheckOutlined />
          </span>
        </button>
      ))}
    </div>
  );
};

export default DeviceKindTiles;
