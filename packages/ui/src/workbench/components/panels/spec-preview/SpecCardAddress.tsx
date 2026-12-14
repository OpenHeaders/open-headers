/**
 * SpecCardAddress — the address a call goes to, in a box of its own:
 * what its server gives set quiet, then what the part itself adds — an
 * operation's path — in the card's own colour, so the path is what the
 * eye finds; a name in braces in the path is set quiet too
 * (`SpecCardTemplated`). `flush` at the top of what holds it.
 */

import type React from 'react';
import type { SpecCardAddress as Address } from '../../specs/spec-card';
import SpecCardTemplated from './SpecCardTemplated';

interface SpecCardAddressProps {
  address: Address;
  flush?: boolean;
}

const SpecCardAddress: React.FC<SpecCardAddressProps> = ({ address, flush = false }) => (
  <div className="oh-spec-card-address" style={{ marginTop: flush ? 0 : 6 }} data-testid="spec-card-url">
    {address.server !== undefined && (
      <span className="oh-spec-card-address-server" data-testid="spec-card-url-server">
        {address.server}
      </span>
    )}
    <span className="oh-spec-card-address-path" data-testid="spec-card-url-path">
      <SpecCardTemplated text={address.path} />
    </span>
  </div>
);

export default SpecCardAddress;
