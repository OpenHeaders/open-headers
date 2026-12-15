/**
 * A row, open: everything an administrator reads and changes on one
 * user, as cards in two columns — workspace access on the left; what the
 * user holds on the organization over how they sign in on the right —
 * and a foot under both. A service account holds no organization roles,
 * so its right column is how it signs in alone. The cards read the
 * page's model themselves; the row only lays them out.
 */

import type React from 'react';
import type { DirectoryUser } from '../use-server-directory';
import AccessCard from './AccessCard';
import OpenUserFoot from './OpenUserFoot';
import OrganizationCard from './OrganizationCard';
import SignInCard from './SignInCard';
import type { OpenUserField } from './UserFieldDialogs';
import { isServiceAccount } from './user-facts';

const OpenUser: React.FC<{
  user: DirectoryUser;
  onOpenField: (open: OpenUserField) => void;
}> = ({ user, onOpenField }) => (
  <div style={{ padding: '4px 4px 8px' }} data-testid={`server-admin-user-open-${user.userId}`}>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start' }}>
      <AccessCard user={user} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {!isServiceAccount(user) && <OrganizationCard user={user} />}
        <SignInCard user={user} onOpenField={onOpenField} />
      </div>
    </div>
    <OpenUserFoot user={user} />
  </div>
);

export default OpenUser;
