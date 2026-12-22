/**
 * How a user signs in, a line a fact with the action beside it: the
 * email every sign-in route joins on, the local password, and the email
 * their commits are written under. A person admitted without an email
 * can sign in by no route: the repair comes first, and the password
 * action says why it waits. A service account signs in with a token
 * alone, and keeps only the commit email.
 */

import { Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';
import OpenCard from '../OpenCard';
import type { OpenUserField } from './UserFieldDialogs';
import { isDeactivated, isServiceAccount } from './user-facts';

const LABEL_WIDTH = 96;

const FactLine: React.FC<{ label: string; value: string; children?: React.ReactNode }> = ({
  label,
  value,
  children,
}) => {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 30 }}>
      <span style={{ width: LABEL_WIDTH, flex: 'none', color: token.colorTextSecondary }}>{label}</span>
      <span
        style={{
          flex: 1,
          minWidth: 0,
          color: token.colorText,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </span>
      {children}
    </div>
  );
};

const SignInCard: React.FC<{
  user: DirectoryUser;
  onOpenField: (open: OpenUserField) => void;
}> = ({ user, onOpenField }) => {
  const t = useT();
  const { token } = theme.useToken();
  const service = isServiceAccount(user);
  const locked = isDeactivated(user);
  const none = t('workbench.serverAdmin.users.none');
  const link = { paddingInline: 0 };

  return (
    <OpenCard title={t('workbench.serverAdmin.users.signInTitle')}>
      {service ? (
        <div style={{ display: 'flex', alignItems: 'center', minHeight: 30, color: token.colorText }}>
          {t('workbench.serverAdmin.users.signsInWithToken')}
        </div>
      ) : (
        <>
          <FactLine label={t('workbench.serverAdmin.users.emailPlaceholder')} value={user.email ?? none}>
            {user.email === null && (
              <Button
                type="link"
                size="small"
                style={link}
                disabled={locked}
                onClick={() => onOpenField({ field: 'email', user })}
                data-testid={`server-admin-email-${user.userId}`}
              >
                {t('workbench.serverAdmin.email.setCta')}
              </Button>
            )}
          </FactLine>
          <FactLine
            label={t('workbench.serverAdmin.password.label')}
            value={user.hasPassword ? t('workbench.serverAdmin.password.isSet') : none}
          >
            <Tooltip title={user.email === null ? t('workbench.serverAdmin.password.needsEmail') : undefined}>
              <Button
                type="link"
                size="small"
                style={link}
                disabled={locked || user.email === null}
                onClick={() => onOpenField({ field: 'password', user })}
                data-testid={`server-admin-password-${user.userId}`}
              >
                {user.hasPassword
                  ? t('workbench.serverAdmin.password.resetCta')
                  : t('workbench.serverAdmin.password.setCta')}
              </Button>
            </Tooltip>
          </FactLine>
        </>
      )}
      <FactLine
        label={t('workbench.serverAdmin.gitEmail.label')}
        value={user.gitEmail ?? (user.email === null ? none : t('workbench.serverAdmin.gitEmail.sameAsEmail'))}
      >
        <Button
          type="link"
          size="small"
          style={link}
          disabled={locked}
          onClick={() => onOpenField({ field: 'gitEmail', user })}
          data-testid={`server-admin-git-email-${user.userId}`}
        >
          {user.gitEmail !== null
            ? t('workbench.serverAdmin.gitEmail.changeCta')
            : t('workbench.serverAdmin.gitEmail.setCta')}
        </Button>
      </FactLine>
    </OpenCard>
  );
};

export default SignInCard;
