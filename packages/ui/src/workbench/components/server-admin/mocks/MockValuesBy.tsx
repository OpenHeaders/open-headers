/**
 * Whose values a mock answers with, drawn as the Users list draws a
 * person (`PersonAvatar`): the reader as "You", anyone else by the name
 * the directory has for them today, a deactivated user in grey. A user
 * the directory holds no record for reads as the server wrote them; a
 * mock that names no person shows a dash.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import PersonAvatar from '../PersonAvatar';
import { isDeactivated, isServiceAccount } from '../users/user-facts';
import { type MockLine, valuesByName } from './mock-line';

const ONE_LINE: React.CSSProperties = {
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const MockValuesBy: React.FC<{ line: MockLine }> = ({ line }) => {
  const t = useT();
  const { token } = theme.useToken();
  const name = valuesByName(line, t);
  const { user } = line;
  if (name === null) return <span style={{ color: token.colorTextQuaternary }}>—</span>;
  if (user === undefined) {
    return (
      <span style={{ ...ONE_LINE, fontFamily: token.fontFamilyCode, fontSize: 12, color: token.colorTextSecondary }}>
        {name}
      </span>
    );
  }
  const deactivated = isDeactivated(user);
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <PersonAvatar
        userId={user.userId}
        name={user.displayName}
        size={20}
        service={isServiceAccount(user)}
        deactivated={deactivated}
      />
      <span style={{ ...ONE_LINE, color: deactivated ? token.colorTextTertiary : token.colorText }}>{name}</span>
    </span>
  );
};

export default MockValuesBy;
