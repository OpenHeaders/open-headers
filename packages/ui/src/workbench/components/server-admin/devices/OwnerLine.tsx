/**
 * One owner as the picker draws them, in its list and once picked: the
 * round mark, the name over one quiet line, and the workspace and role
 * that say what a device of theirs may do.
 */

import { Avatar, Tag, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { isDirectoryRole, ROLE_LABELS } from '../users/directory-roles';
import type { OwnerAccess } from './device-owner';

/** The first workspace and its role, and how many more there are. */
export const AccessTag: React.FC<{ access: readonly OwnerAccess[] }> = ({ access }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [first] = access;
  if (first === undefined) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 'none' }}>
      <Tag variant="filled" style={{ marginInlineEnd: 0 }}>
        {first.workspace} · {isDirectoryRole(first.role) ? t(ROLE_LABELS[first.role]) : first.role}
      </Tag>
      {access.length > 1 && <span style={{ fontSize: 12, color: token.colorTextSecondary }}>+{access.length - 1}</span>}
    </span>
  );
};

const OwnerLine: React.FC<{
  /** Initials, or an icon where the line is nobody's. */
  mark: React.ReactNode;
  name: string;
  under: string;
  access?: readonly OwnerAccess[];
  trailing?: React.ReactNode;
}> = ({ mark, name, under, access, trailing }) => {
  const { token } = theme.useToken();
  return (
    <>
      <Avatar
        size={32}
        style={{
          flex: 'none',
          background: token.colorFillSecondary,
          color: token.colorTextSecondary,
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        {mark}
      </Avatar>
      <span style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontWeight: 500, lineHeight: '18px', color: token.colorText }}>{name}</span>
        <span
          style={{
            fontSize: 12,
            lineHeight: '16px',
            color: token.colorTextSecondary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {under}
        </span>
      </span>
      {access !== undefined && <AccessTag access={access} />}
      {trailing}
    </>
  );
};

export default OwnerLine;
