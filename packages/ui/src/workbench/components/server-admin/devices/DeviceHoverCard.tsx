/**
 * What the small card over a line's name holds: the line under the name
 * said whole, then what the line has no room for — a sign-in's label,
 * the client's version, the token's ID.
 */

import type React from 'react';
import type { DeviceCardFact } from './device-line';

const DeviceHoverCard: React.FC<{ parts: readonly string[]; facts: readonly DeviceCardFact[] }> = ({
  parts,
  facts,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, padding: 2 }}>
    <div>{parts.join(' · ')}</div>
    {facts.map((fact) => (
      <div key={fact.term} style={{ display: 'flex', gap: 8 }}>
        <span style={{ flex: 'none', opacity: 0.65 }}>{fact.term}</span>
        <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{fact.value}</span>
      </div>
    ))}
  </div>
);

export default DeviceHoverCard;
